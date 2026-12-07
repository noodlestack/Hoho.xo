from __future__ import annotations

import asyncio
import hmac
import json
import os
import secrets
import time
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, StreamingResponse

from app.config import (
    ORNAMENT_COLORS,
    ORNAMENT_TYPES,
    STATIONERY_THEME_IDS,
    WAX_SEAL_IDS,
    default_tree_config,
    get_kofi_url,
    get_site_origin,
    parse_handle,
    parse_spotify_url,
    sanitize_config_patch,
)
from app.moderation import classify_message
from app.og_and_qr import generate_qr_matrix
from app.security import (
    assert_same_origin,
    check_rate_limit,
    clear_owner_cookie,
    derive_owner_session_token,
    generate_owner_token,
    get_client_ip_hash,
    get_owner_token_from_request,
    hash_owner_token,
    hash_password,
    is_production_runtime,
    set_owner_cookie,
    verify_owner_token,
    verify_password,
)
from app.store import (
    append_audit_event,
    append_message,
    append_milk_supporter,
    create_tree_if_absent,
    delete_message,
    delete_tree_and_data,
    get_max_messages_per_tree,
    get_tree_meta,
    is_kv_configured,
    is_storage_configured_for_runtime,
    list_audit_events,
    list_messages,
    list_milk_supporters,
    mark_all_messages_read,
    save_tree_meta,
    to_public_tree_data,
    update_message,
)

router = APIRouter()

# In-process SSE subscribers for real-time ornament drops per handle
_STREAM_SUBSCRIBERS: dict[str, set[asyncio.Queue[dict[str, Any]]]] = defaultdict(set)


def _christmas_unlock_iso(now: datetime | None = None) -> tuple[bool, str | None]:
    """Return (is_sealed_now, sealed_until_iso) for Christmas Day (Dec 25 00:00 UTC)."""
    cur = now or datetime.now(UTC)
    target = datetime(cur.year, 12, 25, 0, 0, tzinfo=UTC)
    if cur < target:
        return True, target.isoformat().replace("+00:00", "Z")
    return False, None


def _redact_one_time_previews(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Never expose unrevealed or already-consumed one-time reveal letter text in list previews."""
    out: list[dict[str, Any]] = []
    for m in messages:
        if m.get("oneTimeReveal"):
            out.append(
                {
                    **m,
                    "body": "",
                    "oneTimePending": not bool(m.get("revealedAt")),
                    "oneTimeConsumed": bool(m.get("revealedAt")),
                }
            )
        else:
            out.append(m)
    return out


def _apply_christmas_lock(
    config: dict[str, Any], messages: list[dict[str, Any]]
) -> tuple[list[dict[str, Any]], bool, str | None]:
    """Server-enforced Dec 25 seal: redacts letter bodies before Christmas Day when enabled."""
    safe_msgs = _redact_one_time_previews(messages)
    if not config.get("christmasLock"):
        return safe_msgs, False, None
    is_sealed, until_iso = _christmas_unlock_iso()
    if not is_sealed:
        return safe_msgs, False, None
    redacted = [
        {
            **m,
            "body": "",
            "sealed": True,
            "sealedUntil": until_iso,
        }
        for m in safe_msgs
    ]
    return redacted, True, until_iso


def _broadcast_ornament_drop(handle: str, ornament: dict[str, Any]) -> None:
    queues = list(_STREAM_SUBSCRIBERS.get(handle, ()))
    for q in queues:
        try:
            q.put_nowait({"type": "ornament", "ornament": ornament})
        except asyncio.QueueFull:
            pass


@router.get("/api/handles/check")
async def api_check_handle(request: Request, handle: str = "") -> JSONResponse:
    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(f"hcheck:{ip_hash}", limit=60, window_sec=60)
    if not rl["allowed"]:
        return JSONResponse({"ok": False, "error": "Too many checks. Please pause a moment."}, status_code=429)
    raw = (handle or "").strip().lstrip("@").lower()
    if len(raw) < 3:
        return JSONResponse({"ok": True, "available": False, "reason": "At least 3 characters (letters, numbers, _)."})
    clean = parse_handle(raw)
    if not clean:
        return JSONResponse({"ok": True, "available": False, "reason": "Use 3–20 lowercase letters, numbers, or _ (no reserved words)."})
    meta = await get_tree_meta(clean)
    if meta:
        return JSONResponse({"ok": True, "available": False, "handle": clean, "reason": f"@{clean} is already planted."})
    return JSONResponse({"ok": True, "available": True, "handle": clean, "reason": f"@{clean} is available"})


@router.get("/api/health")
async def api_health() -> JSONResponse:
    kv = is_kv_configured()
    durable = kv or not is_production_runtime()
    return JSONResponse(
        {
            "ok": durable,
            "runtime": "python-fastapi",
            "storage": "kv" if kv else "file",
            "durable": durable,
        },
        status_code=200 if durable else 503,
        headers={"Cache-Control": "no-store"},
    )


@router.get("/api/qr")
async def api_qr(
    request: Request,
    url: str = "https://hoho-xo.vercel.app",
    high_contrast: bool = False,
    strict: bool = True,
) -> JSONResponse:
    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(f"qr:{ip_hash}", limit=60, window_sec=60)
    if not rl["allowed"]:
        return JSONResponse({"ok": False, "error": "Too many QR requests."}, status_code=429)
    from urllib.parse import urlparse

    parsed = urlparse(url.strip())
    site_host = urlparse(get_site_origin()).netloc.lower()
    allowed_hosts = {site_host, "hoho-xo.vercel.app", "localhost", "127.0.0.1", "testserver"}
    if parsed.scheme not in ("http", "https") or (parsed.hostname or "").lower() not in allowed_hosts:
        return JSONResponse(
            {"ok": False, "error": "QR endpoint only encodes Hoho.xo links."},
            status_code=400,
        )
    try:
        mat = generate_qr_matrix(url, high_contrast=high_contrast, strict=strict)
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    return JSONResponse(
        mat,
        headers={"Cache-Control": "public, max-age=300"},
    )


@router.get("/api/spotify/oembed")
async def api_spotify_oembed(request: Request, url: str = "") -> JSONResponse:
    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(f"spotify:{ip_hash}", limit=30, window_sec=60)
    if not rl["allowed"]:
        return JSONResponse({"ok": False, "error": "Too many Spotify lookups."}, status_code=429)
    parsed = parse_spotify_url(url)
    if not parsed:
        return JSONResponse(
            {
                "ok": False,
                "error": "Paste a valid Spotify track, album, or playlist link (open.spotify.com/...).",
            },
            status_code=400,
            headers={"Cache-Control": "no-store"},
        )
    title = f"Spotify {parsed['kind'].title()}"
    thumbnail_url = ""
    try:
        async with httpx.AsyncClient(timeout=4.5) as client:
            resp = await client.get(
                "https://open.spotify.com/oembed",
                params={"url": parsed["canonicalUrl"]},
                headers={"User-Agent": "Hoho.xo/3.0"},
            )
            if resp.status_code == 200:
                data = resp.json()
                if isinstance(data.get("title"), str) and data["title"].strip():
                    title = data["title"].strip()[:100]
                if isinstance(data.get("thumbnail_url"), str):
                    thumbnail_url = data["thumbnail_url"]
    except Exception:
        pass
    return JSONResponse(
        {
            "ok": True,
            **parsed,
            "title": title,
            "thumbnailUrl": thumbnail_url,
        },
        headers={"Cache-Control": "public, max-age=300"},
    )


@router.post("/api/auth/logout")
async def api_logout(request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    try:
        body = await request.json()
        if not isinstance(body, dict):
            body = {}
    except Exception:
        body = {}
    clean = parse_handle(body.get("handle"))
    res = JSONResponse({"ok": True}, headers={"Cache-Control": "no-store"})
    if clean:
        clear_owner_cookie(res, clean)
    from app.oauth import OAUTH_SESSION_COOKIE
    from app.security import clear_all_owner_cookies

    clear_all_owner_cookies(request, res)
    res.delete_cookie(
        OAUTH_SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=is_production_runtime(),
        samesite="lax",
    )
    return res


@router.post("/api/trees")
async def api_trees_post(request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    if not is_storage_configured_for_runtime():
        return JSONResponse({"ok": False, "error": "Storage is not configured."}, status_code=503)

    try:
        body: dict[str, Any] = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON payload."}, status_code=400)

    handle = parse_handle(body.get("handle"))
    if not handle:
        return JSONResponse(
            {"ok": False, "error": "Handles use 3–20 letters, numbers, or underscores."},
            status_code=400,
            headers={"Cache-Control": "no-store"},
        )

    mode = str(body.get("mode") or "")
    cookie_token = get_owner_token_from_request(request, handle)
    existing = await get_tree_meta(handle)

    if mode == "session":
        if not existing or not verify_owner_token(
            cookie_token,
            existing.get("ownerTokenHash", ""),
            handle,
            existing.get("passwordHash", ""),
        ):
            return JSONResponse(
                {"ok": False, "authenticated": False, "handle": handle},
                headers={"Cache-Control": "no-store"},
            )
        raw_msgs = await list_messages(handle)
        msgs, sealed, sealed_until = _apply_christmas_lock(existing["config"], raw_msgs)
        res = JSONResponse(
            {
                "ok": True,
                "authenticated": True,
                "handle": handle,
                "created": False,
                "hasPassword": bool(existing.get("passwordHash")),
                "linkedProviders": [b["provider"] for b in existing.get("oauthBindings", [])],
                "config": existing["config"],
                "messages": msgs,
                "sealed": sealed,
                "sealedUntil": sealed_until,
            },
            headers={"Cache-Control": "no-store"},
        )
        if cookie_token:
            set_owner_cookie(res, handle, cookie_token)
        return res

    # Fast path for authenticated owner updating password or syncing
    if mode not in ("register", "login") and existing:
        explicit_key = str(body.get("ownerKey") or "").strip() or None
        for cand in [c for c in (explicit_key, cookie_token) if c]:
            if verify_owner_token(
                cand, existing.get("ownerTokenHash", ""), handle, existing.get("passwordHash", "")
            ):
                active_cookie = cand
                new_pw = str(body.get("newPassword") or "").strip()
                if len(new_pw) >= 6:
                    pw_hash = hash_password(new_pw)
                    existing["passwordHash"] = pw_hash
                    await save_tree_meta(existing)
                    active_cookie = derive_owner_session_token(
                        handle, existing["ownerTokenHash"], pw_hash
                    )
                raw_msgs = await list_messages(handle)
                msgs, sealed, sealed_until = _apply_christmas_lock(existing["config"], raw_msgs)
                res = JSONResponse(
                    {
                        "ok": True,
                        "handle": handle,
                        "created": False,
                        "hasPassword": bool(existing.get("passwordHash")),
                        "linkedProviders": [
                            b["provider"] for b in existing.get("oauthBindings", [])
                        ],
                        "config": existing["config"],
                        "messages": msgs,
                        "sealed": sealed,
                        "sealedUntil": sealed_until,
                    },
                    headers={"Cache-Control": "no-store"},
                )
                set_owner_cookie(res, handle, active_cookie)
                return res

    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(f"claim:{ip_hash}", 15 if is_production_runtime() else 120, 3600)
    if not rl["allowed"]:
        return JSONResponse(
            {
                "ok": False,
                "error": (
                    "Please try again in a moment."
                    if rl["unavailable"]
                    else "Too many login or claim attempts. Try again shortly."
                ),
            },
            status_code=503 if rl["unavailable"] else 429,
            headers={"Retry-After": str(rl["retry_after"]), "Cache-Control": "no-store"},
        )

    password = str(body.get("password") or "").strip()

    if mode == "login":
        if not existing:
            return JSONResponse(
                {"ok": False, "error": f"@{handle} was not found. Create your tree first!"},
                status_code=404,
                headers={"Cache-Control": "no-store"},
            )
        if not password:
            return JSONResponse(
                {"ok": False, "error": "Enter your password to log in."},
                status_code=400,
                headers={"Cache-Control": "no-store"},
            )
        pw_ok = verify_password(password, existing.get("passwordHash"))
        legacy_ok = not pw_ok and verify_owner_token(
            password, existing.get("ownerTokenHash", ""), handle, existing.get("passwordHash", "")
        )
        if not pw_ok and not legacy_ok:
            return JSONResponse(
                {"ok": False, "error": "Incorrect password for this handle."},
                status_code=401,
                headers={"Cache-Control": "no-store"},
            )
        sess = derive_owner_session_token(
            handle, existing["ownerTokenHash"], existing.get("passwordHash", "")
        )
        raw_msgs = await list_messages(handle)
        msgs, sealed, sealed_until = _apply_christmas_lock(existing["config"], raw_msgs)
        res = JSONResponse(
            {
                "ok": True,
                "handle": handle,
                "created": False,
                "hasPassword": bool(existing.get("passwordHash")),
                "linkedProviders": [b["provider"] for b in existing.get("oauthBindings", [])],
                "config": existing["config"],
                "messages": msgs,
                "sealed": sealed,
                "sealedUntil": sealed_until,
            },
            headers={"Cache-Control": "no-store"},
        )
        set_owner_cookie(res, handle, sess)
        return res

    # Register / claim new handle
    if existing:
        return JSONResponse(
            {
                "ok": False,
                "error": f"@{handle} is already taken. Log in if this is your tree, or pick another handle.",
            },
            status_code=409,
            headers={"Cache-Control": "no-store"},
        )
    if mode == "register" and len(password) < 6:
        return JSONResponse(
            {"ok": False, "error": "Choose a password with at least 6 characters."},
            status_code=400,
            headers={"Cache-Control": "no-store"},
        )

    now_iso = datetime.now(UTC).isoformat()
    owner_token = generate_owner_token()
    owner_hash = hash_owner_token(owner_token)
    pw_hash = hash_password(password) if len(password) >= 6 else None
    cfg = sanitize_config_patch(body.get("config"), default_tree_config(handle))
    meta: dict[str, Any] = {
        "handle": handle,
        "ownerTokenHash": owner_hash,
        **({"passwordHash": pw_hash} if pw_hash else {}),
        "config": cfg,
        "createdAt": now_iso,
        "updatedAt": now_iso,
    }
    created = await create_tree_if_absent(meta)
    if not created:
        return JSONResponse(
            {"ok": False, "error": f"@{handle} is already taken."},
            status_code=409,
            headers={"Cache-Control": "no-store"},
        )

    cookie_val = derive_owner_session_token(handle, owner_hash, pw_hash) if pw_hash else owner_token
    res = JSONResponse(
        {
            "ok": True,
            "handle": handle,
            "created": True,
            "hasPassword": bool(pw_hash),
            "linkedProviders": [],
            **({"ownerKey": owner_token} if not mode else {}),
            "config": cfg,
            "messages": [],
        },
        status_code=201,
        headers={"Cache-Control": "no-store"},
    )
    set_owner_cookie(res, handle, cookie_val)
    return res


@router.get("/api/trees/{handle}")
async def api_tree_get(handle: str) -> JSONResponse:
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    msgs = await list_messages(clean) if meta else []
    return JSONResponse(
        {"ok": True, **to_public_tree_data(clean, meta, msgs)},
        headers={"Cache-Control": "no-store"},
    )


@router.patch("/api/trees/{handle}")
async def api_tree_patch(handle: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)
    body = await request.json()
    patch_obj = body.get("config") if isinstance(body.get("config"), dict) else body
    meta["config"] = sanitize_config_patch(patch_obj, meta["config"])
    await save_tree_meta(meta)
    return JSONResponse(
        {"ok": True, "handle": clean, "config": meta["config"]},
        headers={"Cache-Control": "no-store"},
    )


@router.delete("/api/trees/{handle}")
async def api_tree_delete(handle: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)

    await delete_tree_and_data(clean)
    res = JSONResponse(
        {"ok": True, "deleted": True, "handle": clean},
        headers={"Cache-Control": "no-store"},
    )
    clear_owner_cookie(res, clean)
    return res


@router.get("/api/trees/{handle}/mail")
async def api_mail_get(handle: str, request: Request) -> JSONResponse:
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)
    raw_msgs = await list_messages(clean)
    msgs, sealed, sealed_until = _apply_christmas_lock(meta["config"], raw_msgs)
    return JSONResponse(
        {
            "ok": True,
            "handle": clean,
            "config": meta["config"],
            "messages": msgs,
            "unreadCount": sum(1 for m in msgs if not m.get("readAt")),
            "sealed": sealed,
            "sealedUntil": sealed_until,
        },
        headers={"Cache-Control": "no-store"},
    )


@router.get("/api/trees/{handle}/stream")
async def api_tree_stream(handle: str, request: Request) -> StreamingResponse:
    """Server-Sent Events stream for real-time ornament drops on a live 3D tree."""
    clean = parse_handle(handle)
    if not clean:
        return StreamingResponse(
            iter([b'event: error\ndata: {"error":"Tree not found"}\n\n']),
            status_code=404,
            media_type="text/event-stream",
        )

    queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=32)
    _STREAM_SUBSCRIBERS[clean].add(queue)

    async def event_gen():
        try:
            yield f"event: ready\ndata: {json.dumps({'handle': clean})}\n\n"
            # Keep serverless stream bounded (~25s) so client EventSource cleanly reconnects
            deadline = time.monotonic() + 25.0
            while time.monotonic() < deadline:
                if await request.is_disconnected():
                    break
                try:
                    evt = await asyncio.wait_for(queue.get(), timeout=5.0)
                    yield f"event: {evt['type']}\ndata: {json.dumps(evt)}\n\n"
                except TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            _STREAM_SUBSCRIBERS[clean].discard(queue)
            if not _STREAM_SUBSCRIBERS[clean]:
                _STREAM_SUBSCRIBERS.pop(clean, None)

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.patch("/api/trees/{handle}/mail")
async def api_mail_patch(handle: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)
    updated = await mark_all_messages_read(clean)
    return JSONResponse({"ok": True, "markedRead": updated}, headers={"Cache-Control": "no-store"})


@router.post("/api/trees/{handle}/messages")
async def api_messages_post(handle: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    if not is_storage_configured_for_runtime():
        return JSONResponse({"ok": False, "error": "Storage is not configured."}, status_code=503)

    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    if not meta:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    if meta["config"].get("pauseInbox"):
        return JSONResponse(
            {"ok": False, "error": f"@{clean} has paused new letters for now."},
            status_code=403,
        )

    body = await request.json()
    if str(body.get("website") or "").strip():
        return JSONResponse({"ok": False, "error": "Invalid submission."}, status_code=400)

    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(
        f"msg:{ip_hash}:{clean}",
        8 if is_production_runtime() else 60,
        600,
    )
    if not rl["allowed"]:
        return JSONResponse(
            {
                "ok": False,
                "error": (
                    "Please try again in a moment."
                    if rl["unavailable"]
                    else f"Easy there — wait {rl['retry_after']}s before hanging another ornament."
                ),
            },
            status_code=503 if rl["unavailable"] else 429,
            headers={"Retry-After": str(rl["retry_after"]), "Cache-Control": "no-store"},
        )

    existing_msgs = await list_messages(clean)
    if len(existing_msgs) >= get_max_messages_per_tree():
        return JSONResponse(
            {
                "ok": False,
                "error": "This tree is full of ornaments (1,000 hung) — plant your own tree!",
            },
            status_code=409,
        )

    if meta["config"].get("privacyMode") == "invite" and meta["config"].get("inviteCode"):
        supplied_code = str(body.get("inviteCode") or "").strip().upper()
        if supplied_code != str(meta["config"]["inviteCode"]).upper():
            return JSONResponse(
                {"ok": False, "error": "This invite-only tree requires the owner's invite code."},
                status_code=403,
                headers={"Cache-Control": "no-store"},
            )

    raw_text = str(body.get("body") or "")
    verdict = classify_message(raw_text, meta["config"].get("mutedWords", ""))
    if verdict["decision"] == "reject":
        return JSONResponse({"ok": False, "error": verdict["reason"]}, status_code=400)
    sanitized_text = str(verdict.get("sanitized") or raw_text).strip()

    stationery_theme = str(body.get("stationeryTheme") or "cotton").strip().lower()
    if stationery_theme not in STATIONERY_THEME_IDS:
        stationery_theme = "cotton"
    wax_seal = str(body.get("waxSeal") or "star").strip().lower()
    if wax_seal not in WAX_SEAL_IDS:
        wax_seal = "star"
    raw_sender = str(body.get("senderName") or "").strip()[:32]
    sender_name = ""
    if raw_sender:
        s_check = classify_message(raw_sender, meta["config"].get("mutedWords", ""))
        if s_check["decision"] != "reject":
            sender_name = str(s_check.get("sanitized") or raw_sender).strip()[:32]

    one_time = bool(body.get("oneTimeReveal", False))
    expires_at: str | None = None
    raw_exp = body.get("expiresInHours")
    if isinstance(raw_exp, (int, float)) and raw_exp > 0:
        bounded_hours = min(720.0, float(raw_exp))
        expires_at = (datetime.now(UTC) + timedelta(hours=bounded_hours)).isoformat()

    raw_orn = body.get("ornamentType")
    if raw_orn is None:
        orn_type = secrets.randbelow(len(ORNAMENT_TYPES))
    elif isinstance(raw_orn, int) and not isinstance(raw_orn, bool) and 0 <= raw_orn < len(ORNAMENT_TYPES):
        orn_type = raw_orn
    else:
        return JSONResponse(
            {"ok": False, "error": "Invalid ornament selection."},
            status_code=400,
            headers={"Cache-Control": "no-store"},
        )
    raw_col = body.get("colorIdx")
    if raw_col is None:
        color_idx = secrets.randbelow(len(ORNAMENT_COLORS))
    elif isinstance(raw_col, int) and not isinstance(raw_col, bool) and 0 <= raw_col < len(ORNAMENT_COLORS):
        color_idx = raw_col
    else:
        return JSONResponse(
            {"ok": False, "error": "Invalid ornament color selection."},
            status_code=400,
            headers={"Cache-Control": "no-store"},
        )

    msg = {
        "id": f"m_{secrets.token_hex(8)}",
        "seq": len(existing_msgs) + 1,
        "body": sanitized_text,
        "senderName": sender_name,
        "stationeryTheme": stationery_theme,
        "waxSeal": wax_seal,
        "ornamentType": orn_type,
        "colorIdx": color_idx,
        "seed": int(time.time() * 1000) % 1000000,
        "status": "visible",
        "oneTimeReveal": one_time,
        "revealedAt": None,
        "expiresAt": expires_at,
        "deletedAt": None,
        "reportedCount": 0,
        "readAt": None,
        "starred": False,
        "replied": False,
        "createdAt": datetime.now(UTC).isoformat(),
    }
    saved = await append_message(clean, msg)
    await append_audit_event(clean, "created", saved["id"])
    public_ornament = {
        "id": saved["id"],
        "seq": saved["seq"],
        "ornamentType": saved["ornamentType"],
        "colorIdx": saved["colorIdx"],
        "seed": saved["seed"],
        "status": "visible",
        "readAt": None,
        "createdAt": saved["createdAt"],
    }
    _broadcast_ornament_drop(clean, public_ornament)
    return JSONResponse(
        {
            "ok": True,
            "ornament": public_ornament,
            "selfHarmNotice": bool(verdict.get("selfHarmNotice")),
        },
        status_code=201,
        headers={"Cache-Control": "no-store"},
    )


@router.patch("/api/trees/{handle}/messages/{msg_id}")
async def api_message_patch(handle: str, msg_id: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)

    body = await request.json()
    patch: dict[str, Any] = {}
    if body.get("markRead") is True or body.get("read") is True:
        patch["readAt"] = datetime.now(UTC).isoformat()
    if isinstance(body.get("starred"), bool):
        patch["starred"] = body["starred"]
    if body.get("replied") is True:
        patch["replied"] = True
    if body.get("reportReason"):
        patch["status"] = "hidden"
        patch["reported"] = True
        patch["reportReason"] = str(body.get("reportReason"))[:160]

    updated = await update_message(clean, msg_id, patch)
    if not updated:
        return JSONResponse({"ok": False, "error": "Message not found."}, status_code=404)
    return JSONResponse({"ok": True, "message": updated}, headers={"Cache-Control": "no-store"})


@router.post("/api/trees/{handle}/report")
async def api_tree_report(handle: str, request: Request) -> JSONResponse:
    """Discreet visitor abuse/safety report endpoint with rate limiting and idempotency."""
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    if not meta:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)

    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(f"report:{ip_hash}:{clean}", 3, 3600)
    if not rl["allowed"]:
        return JSONResponse(
            {"ok": True, "recorded": True, "duplicate": True},
            status_code=200,
            headers={"Cache-Control": "no-store"},
        )
    try:
        body = await request.json()
    except Exception:
        body = {}
    reason = str(body.get("reason") or "Abusive or unsafe content").strip()[:200]
    reports = list(meta.get("reports", []))
    if not any(r.get("reporterHash") == ip_hash for r in reports):
        reports.append(
            {
                "reporterHash": ip_hash,
                "reason": reason,
                "reportedAt": datetime.now(UTC).isoformat(),
            }
        )
        meta["reports"] = reports[-50:]
        await save_tree_meta(meta)
    return JSONResponse(
        {"ok": True, "recorded": True, "duplicate": False},
        status_code=201,
        headers={"Cache-Control": "no-store"},
    )


@router.post("/api/trees/{handle}/invite/rotate")
async def api_invite_rotate(handle: str, request: Request) -> JSONResponse:
    """Owner-authenticated invite code generator/revoker for invite-only trees."""
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)
    new_code = secrets.token_hex(3).upper()
    meta["config"]["privacyMode"] = "invite"
    meta["config"]["inviteCode"] = new_code
    await save_tree_meta(meta)
    return JSONResponse(
        {"ok": True, "privacyMode": "invite", "inviteCode": new_code},
        headers={"Cache-Control": "no-store"},
    )


@router.post("/api/trees/{handle}/messages/{msg_id}/reveal")
async def api_message_reveal(handle: str, msg_id: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)

    msgs = await list_messages(clean)
    target = next((m for m in msgs if m.get("id") == msg_id), None)
    if not target:
        return JSONResponse({"ok": False, "error": "Message not found."}, status_code=404)

    if meta["config"].get("christmasLock"):
        sealed, until_iso = _christmas_unlock_iso()
        if sealed:
            return JSONResponse(
                {"ok": False, "error": f"Sealed until {until_iso}."},
                status_code=403,
                headers={"Cache-Control": "no-store"},
            )

    if target.get("oneTimeReveal") and target.get("revealedAt"):
        return JSONResponse(
            {"ok": False, "error": "This one-time letter has already been revealed and burned."},
            status_code=410,
            headers={"Cache-Control": "no-store"},
        )

    body_text = target.get("body", "")
    now_iso = datetime.now(UTC).isoformat()
    patch: dict[str, Any] = {"readAt": target.get("readAt") or now_iso}
    if target.get("oneTimeReveal"):
        patch["revealedAt"] = now_iso
        patch["body"] = ""
    await update_message(clean, msg_id, patch)
    await append_audit_event(clean, "revealed", msg_id)
    return JSONResponse(
        {
            "ok": True,
            "id": msg_id,
            "body": body_text,
            "oneTimeReveal": bool(target.get("oneTimeReveal")),
            "revealedAt": now_iso,
        },
        headers={"Cache-Control": "no-store"},
    )


@router.post("/api/trees/{handle}/messages/{msg_id}/report")
async def api_message_report(handle: str, msg_id: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(f"report:{ip_hash}:{clean}", 10, 600)
    if not rl["allowed"]:
        return JSONResponse({"ok": False, "error": "Too many reports."}, status_code=429)

    msgs = await list_messages(clean)
    target = next((m for m in msgs if m.get("id") == msg_id), None)
    if not target:
        return JSONResponse({"ok": False, "error": "Message not found."}, status_code=404)

    count = int(target.get("reportedCount", 0)) + 1
    new_status = "hidden" if count >= 3 else "flagged"
    patch: dict[str, Any] = {"reportedCount": count, "status": new_status}
    await update_message(clean, msg_id, patch)
    await append_audit_event(clean, "reported", msg_id)
    return JSONResponse({"ok": True, "reported": True, "status": new_status}, headers={"Cache-Control": "no-store"})


@router.delete("/api/trees/{handle}/messages/{msg_id}")
async def api_message_delete(
    handle: str, msg_id: str, request: Request, soft: bool = False
) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)

    if soft:
        updated = await update_message(clean, msg_id, {"deletedAt": datetime.now(UTC).isoformat()})
        if not updated:
            return JSONResponse({"ok": False, "error": "Message not found."}, status_code=404)
        await append_audit_event(clean, "soft_deleted", msg_id)
        return JSONResponse({"ok": True, "deleted": True, "soft": True}, headers={"Cache-Control": "no-store"})

    deleted = await delete_message(clean, msg_id)
    if not deleted:
        return JSONResponse({"ok": False, "error": "Message not found."}, status_code=404)
    await append_audit_event(clean, "deleted", msg_id)
    return JSONResponse({"ok": True, "deleted": True, "soft": False}, headers={"Cache-Control": "no-store"})


@router.post("/api/trees/{handle}/messages/{msg_id}/restore")
async def api_message_restore(handle: str, msg_id: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)
    updated = await update_message(clean, msg_id, {"deletedAt": None})
    if not updated:
        return JSONResponse({"ok": False, "error": "Message not found."}, status_code=404)
    await append_audit_event(clean, "restored", msg_id)
    return JSONResponse({"ok": True, "restored": True}, headers={"Cache-Control": "no-store"})


@router.get("/api/trees/{handle}/audit")
async def api_tree_audit(handle: str, request: Request) -> JSONResponse:
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)
    events = await list_audit_events(clean)
    return JSONResponse({"ok": True, "events": events}, headers={"Cache-Control": "no-store"})


@router.post("/api/trees/{handle}/supporter")
async def api_supporter_post(handle: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    meta = await get_tree_meta(clean)
    token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse({"ok": False, "error": "Owner authentication required."}, status_code=401)
    ip_hash = get_client_ip_hash(request)
    rl = await check_rate_limit(f"supporter:{ip_hash}", limit=15, window_sec=600)
    if not rl["allowed"]:
        return JSONResponse({"ok": False, "error": "Too many attempts."}, status_code=429)
    try:
        body = await request.json()
        if not isinstance(body, dict):
            raise ValueError("not dict")
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON payload."}, status_code=400)
    code = str(body.get("code") or "").strip().upper()
    default_codes = "" if is_production_runtime() else "HOHO-STAR-2026"
    valid_codes = {
        c.strip().upper()
        for c in os.environ.get("HOHO_SUPPORTER_CODES", default_codes).split(",")
        if c.strip()
    }
    if not code or code not in valid_codes:
        return JSONResponse({"ok": False, "error": "Invalid supporter code."}, status_code=400)
    meta["config"]["supporter"] = True
    await save_tree_meta(meta)
    return JSONResponse({"ok": True, "supporter": True}, headers={"Cache-Control": "no-store"})


@router.get("/api/milk-supporters")
async def api_milk_supporters() -> JSONResponse:
    supporters = await list_milk_supporters()
    milk_count = sum(int(s.get("cups", 1)) for s in supporters)
    return JSONResponse(
        {
            "ok": True,
            "milkCount": milk_count,
            "supporters": supporters[:20],
            "kofiUrl": get_kofi_url(),
        },
        headers={"Cache-Control": "public, max-age=15"},
    )


@router.post("/api/kofi/webhook")
async def api_kofi_webhook(request: Request) -> JSONResponse:
    """Verified Ko-fi webhook that fills Mochi's milk bowl when a real supporter donates."""
    expected_token = os.environ.get("KOFI_VERIFICATION_TOKEN", "").strip()
    if not expected_token:
        return JSONResponse({"ok": False, "error": "Webhook not configured."}, status_code=503)
    raw_payload: dict[str, Any] = {}
    ctype = (request.headers.get("content-type") or "").lower()
    try:
        if "application/x-www-form-urlencoded" in ctype or "multipart/form-data" in ctype:
            form = await request.form()
            raw_str = str(form.get("data") or "{}")
            raw_payload = json.loads(raw_str)
        else:
            raw_payload = await request.json()
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid webhook payload."}, status_code=400)

    token = str(raw_payload.get("verification_token") or "").strip()
    if not token or not hmac.compare_digest(token, expected_token):
        return JSONResponse({"ok": False, "error": "Invalid verification token."}, status_code=403)

    from_name = str(raw_payload.get("from_name") or "Kind Friend").strip()[:40]
    if not raw_payload.get("is_public", True):
        from_name = "Anonymous Friend"
    try:
        amt = float(raw_payload.get("amount") or 3.0)
    except Exception:
        amt = 3.0
    cups = max(1, min(20, int(round(amt / 3.0)) or 1))
    msg = str(raw_payload.get("message") or "").strip()[:120] if raw_payload.get("is_public", True) else ""
    entry = await append_milk_supporter(from_name, cups, msg)
    return JSONResponse({"ok": True, "recorded": entry})
