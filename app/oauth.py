from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, RedirectResponse

from app.config import (
    default_tree_config,
    get_site_origin,
    parse_handle,
    sanitize_config_patch,
)
from app.security import (
    assert_same_origin,
    check_rate_limit,
    derive_owner_session_token,
    generate_owner_token,
    get_client_ip_hash,
    get_owner_token_from_request,
    get_session_signing_secret,
    hash_oauth_subject,
    hash_owner_token,
    hash_password,
    is_production_runtime,
    set_owner_cookie,
    verify_owner_token,
)
from app.store import (
    bind_oauth_account,
    create_tree_if_absent,
    find_handles_by_oauth,
    get_tree_meta,
    is_storage_configured_for_runtime,
    list_messages,
    unbind_oauth_account,
)

router = APIRouter()

OAUTH_STATE_COOKIE = "hoho_oauth_state"
OAUTH_SESSION_COOKIE = "hoho_oauth_session"

_TEST_OAUTH_RESOLVER: Any = None


def set_test_oauth_resolver(fn: Any) -> None:
    global _TEST_OAUTH_RESOLVER
    _TEST_OAUTH_RESOLVER = fn


def is_google_auth_configured() -> bool:
    return bool(
        os.environ.get("GOOGLE_CLIENT_ID", "").strip()
        and os.environ.get("GOOGLE_CLIENT_SECRET", "").strip()
    )


def _sign_payload(payload: dict[str, Any]) -> str:
    raw = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    ).decode("ascii")
    sig = hmac.new(
        get_session_signing_secret().encode("utf-8"),
        raw.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    return f"{raw}.{sig}"


def _verify_payload(token: str | None) -> dict[str, Any] | None:
    if not token or "." not in token:
        return None
    raw, sig = token.rsplit(".", 1)
    expected = hmac.new(
        get_session_signing_secret().encode("utf-8"),
        raw.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(sig.encode("ascii"), expected.encode("ascii")):
        return None
    try:
        data = json.loads(base64.urlsafe_b64decode(raw.encode("ascii")).decode("utf-8"))
        if not isinstance(data, dict):
            return None
        if float(data.get("exp", 0)) < time.time():
            return None
        return data
    except Exception:
        return None


def _resolve_origin_for_oauth(request: Request) -> str:
    env_url = os.environ.get("BETTER_AUTH_URL", "").strip().rstrip("/")
    if env_url and is_production_runtime() and os.environ.get("VERCEL_ENV") == "production":
        return env_url
    host = request.headers.get("x-forwarded-host") or request.headers.get("host") or ""
    proto = request.headers.get("x-forwarded-proto") or request.url.scheme or "https"
    if host:
        return f"{proto}://{host}".rstrip("/")
    return env_url or get_site_origin()


def get_verified_oauth_session(request: Request) -> dict[str, str] | None:
    """Verifies signed HttpOnly OAuth session inside every Route Handler (never middleware-only)."""
    if _TEST_OAUTH_RESOLVER is not None:
        return _TEST_OAUTH_RESOLVER(request)
    data = _verify_payload(request.cookies.get(OAUTH_SESSION_COOKIE))
    if not data:
        return None
    provider = str(data.get("provider", ""))
    sub_hash = str(data.get("subHash", ""))
    if provider not in ("google", "facebook") or len(sub_hash) < 32:
        return None
    return {"provider": provider, "subHash": sub_hash}


@router.get("/api/auth/oauth-status")
async def oauth_status(request: Request) -> JSONResponse:
    google_enabled = is_google_auth_configured()
    identity = get_verified_oauth_session(request)
    session_payload = None
    if identity:
        handles = await find_handles_by_oauth(identity["provider"], identity["subHash"])
        session_payload = {"provider": identity["provider"], "linkedHandles": handles}
    return JSONResponse(
        {
            "ok": True,
            "googleEnabled": google_enabled,
            "facebookEnabled": False,
            "oauthSession": session_payload,
        },
        headers={"Cache-Control": "no-store"},
    )


def _build_google_auth_redirect(request: Request, callback_url: str) -> tuple[str, str]:
    clean_cb = str(callback_url or "/")
    if not clean_cb.startswith("/") or clean_cb.startswith("//"):
        clean_cb = "/"

    state = secrets.token_urlsafe(24)
    verifier = secrets.token_urlsafe(48)
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest())
        .decode("ascii")
        .rstrip("=")
    )

    origin = _resolve_origin_for_oauth(request)
    redirect_uri = f"{origin}/api/auth/callback/google"
    params = urlencode(
        {
            "response_type": "code",
            "client_id": os.environ["GOOGLE_CLIENT_ID"].strip(),
            "redirect_uri": redirect_uri,
            "scope": "openid email profile",
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "access_type": "online",
            "prompt": "select_account",
        }
    )
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{params}"

    state_cookie = _sign_payload(
        {
            "state": state,
            "verifier": verifier,
            "callback": clean_cb,
            "redirect_uri": redirect_uri,
            "exp": time.time() + 600,
        }
    )
    return auth_url, state_cookie


@router.get("/api/auth/google/start")
async def start_google_signin_get(request: Request, callbackURL: str = "/") -> RedirectResponse:
    if not is_google_auth_configured():
        return RedirectResponse("/?oauth_error=not_configured", status_code=302)
    auth_url, state_cookie = _build_google_auth_redirect(request, callbackURL)
    res = RedirectResponse(auth_url, status_code=302)
    res.headers["Cache-Control"] = "no-store"
    res.set_cookie(
        key=OAUTH_STATE_COOKIE,
        value=state_cookie,
        max_age=600,
        httponly=True,
        secure=is_production_runtime(),
        samesite="lax",
        path="/",
    )
    return res


@router.post("/api/auth/sign-in/social")
async def start_google_signin(request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    if not is_google_auth_configured():
        return JSONResponse(
            {"ok": False, "error": "Google Sign-In is not configured on this server."},
            status_code=503,
            headers={"Cache-Control": "no-store"},
        )

    body: dict[str, Any] = {}
    if request.headers.get("content-type", "").startswith("application/json"):
        try:
            raw = await request.json()
            if isinstance(raw, dict):
                body = raw
        except Exception:
            return JSONResponse({"ok": False, "error": "Invalid JSON payload."}, status_code=400)
    auth_url, state_cookie = _build_google_auth_redirect(request, str(body.get("callbackURL") or "/"))
    res = JSONResponse(
        {"ok": True, "url": auth_url, "redirect": True},
        headers={"Cache-Control": "no-store"},
    )
    res.set_cookie(
        key=OAUTH_STATE_COOKIE,
        value=state_cookie,
        max_age=600,
        httponly=True,
        secure=is_production_runtime(),
        samesite="lax",
        path="/",
    )
    return res


@router.get("/api/auth/callback/google")
async def google_oauth_callback(
    request: Request, code: str = "", state: str = "", error: str = ""
) -> RedirectResponse:
    if error or not code or not state:
        return RedirectResponse("/?oauth_error=cancelled", status_code=302)

    state_data = _verify_payload(request.cookies.get(OAUTH_STATE_COOKIE))
    if not state_data or not hmac.compare_digest(str(state_data.get("state", "")), state):
        return RedirectResponse("/?oauth_error=invalid_state", status_code=302)

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            token_res = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": os.environ.get("GOOGLE_CLIENT_ID", "").strip(),
                    "client_secret": os.environ.get("GOOGLE_CLIENT_SECRET", "").strip(),
                    "redirect_uri": state_data["redirect_uri"],
                    "grant_type": "authorization_code",
                    "code_verifier": state_data["verifier"],
                },
            )
            token_res.raise_for_status()
            token_json = token_res.json()

            sub = ""
            expected_cid = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
            id_token = str(token_json.get("id_token", ""))
            if id_token.count(".") == 2:
                seg = id_token.split(".")[1]
                seg += "=" * (-len(seg) % 4)
                claims = json.loads(base64.urlsafe_b64decode(seg).decode("utf-8"))
                iss = str(claims.get("iss", ""))
                aud = str(claims.get("aud", ""))
                exp = float(claims.get("exp", 0) or 0)
                if (
                    iss in ("https://accounts.google.com", "accounts.google.com")
                    and (not expected_cid or aud == expected_cid)
                    and exp > time.time() - 60
                ):
                    sub = str(claims.get("sub", "")).strip()

            if not sub and token_json.get("access_token"):
                info_res = await client.get(
                    "https://openidconnect.googleapis.com/v1/userinfo",
                    headers={"Authorization": f"Bearer {token_json['access_token']}"},
                )
                info_res.raise_for_status()
                sub = str(info_res.json().get("sub", "")).strip()

            if not sub:
                return RedirectResponse("/?oauth_error=missing_sub", status_code=302)

            # Immediately hash opaque Google `sub` and discard email, name, and photo!
            sub_hash = hash_oauth_subject("google", sub)
    except Exception:
        return RedirectResponse("/?oauth_error=exchange_failed", status_code=302)

    callback_dest = str(state_data.get("callback") or "/")
    if not callback_dest.startswith("/") or callback_dest.startswith("//"):
        callback_dest = "/"

    session_val = _sign_payload(
        {
            "provider": "google",
            "subHash": sub_hash,
            "exp": time.time() + 60 * 60 * 24 * 7,
        }
    )
    redirect = RedirectResponse(callback_dest, status_code=302)
    redirect.delete_cookie(
        OAUTH_STATE_COOKIE,
        path="/",
        httponly=True,
        secure=is_production_runtime(),
        samesite="lax",
    )
    redirect.set_cookie(
        key=OAUTH_SESSION_COOKIE,
        value=session_val,
        max_age=60 * 60 * 24 * 7,
        httponly=True,
        secure=is_production_runtime(),
        samesite="lax",
        path="/",
    )
    return redirect


@router.post("/api/auth/sign-out")
async def oauth_sign_out(request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    res = JSONResponse({"ok": True}, headers={"Cache-Control": "no-store"})
    res.delete_cookie(
        OAUTH_SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=is_production_runtime(),
        samesite="lax",
    )
    return res


@router.post("/api/auth/oauth-trees")
async def oauth_trees_action(request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    if not is_storage_configured_for_runtime():
        return JSONResponse({"ok": False, "error": "Storage is not configured."}, status_code=503)

    identity = get_verified_oauth_session(request)
    if not identity:
        return JSONResponse(
            {"ok": False, "error": "Sign in with Google first to continue."},
            status_code=401,
            headers={"Cache-Control": "no-store"},
        )

    try:
        body = await request.json()
        if not isinstance(body, dict):
            raise ValueError("not dict")
    except Exception:
        return JSONResponse({"ok": False, "error": "Invalid JSON payload."}, status_code=400)
    action = str(body.get("action", ""))
    handle = parse_handle(body.get("handle"))
    if not handle:
        return JSONResponse(
            {"ok": False, "error": "Handles use 3–20 letters, numbers, or underscores."},
            status_code=400,
        )

    if action == "unlock":
        meta = await get_tree_meta(handle)
        if not meta:
            return JSONResponse({"ok": False, "error": f"@{handle} was not found."}, status_code=404)
        matched = any(
            b.get("provider") == identity["provider"]
            and b.get("subjectHash") == identity["subHash"]
            for b in meta.get("oauthBindings", [])
        )
        if not matched:
            return JSONResponse(
                {"ok": False, "error": "This Google account is not linked to that handle."},
                status_code=401,
                headers={"Cache-Control": "no-store"},
            )
        from app.routes_api import _apply_christmas_lock

        raw_msgs = await list_messages(handle)
        msgs, sealed, sealed_until = _apply_christmas_lock(meta["config"], raw_msgs)
        sess = derive_owner_session_token(
            handle, meta["ownerTokenHash"], meta.get("passwordHash", "")
        )
        res = JSONResponse(
            {
                "ok": True,
                "handle": handle,
                "created": False,
                "hasPassword": bool(meta.get("passwordHash")),
                "linkedProviders": [b["provider"] for b in meta.get("oauthBindings", [])],
                "config": meta["config"],
                "messages": msgs,
                "sealed": sealed,
                "sealedUntil": sealed_until,
            },
            headers={"Cache-Control": "no-store"},
        )
        set_owner_cookie(res, handle, sess)
        return res

    if action == "claim":
        ip_hash = get_client_ip_hash(request)
        rl = await check_rate_limit(f"claim:{ip_hash}", 10 if is_production_runtime() else 120, 3600)
        if not rl["allowed"]:
            return JSONResponse(
                {"ok": False, "error": "Too many claim attempts. Try again shortly."},
                status_code=503 if rl["unavailable"] else 429,
                headers={"Retry-After": str(rl["retry_after"]), "Cache-Control": "no-store"},
            )

        existing = await get_tree_meta(handle)
        if existing:
            return JSONResponse(
                {"ok": False, "error": f"@{handle} is already taken. Pick another handle."},
                status_code=409,
                headers={"Cache-Control": "no-store"},
            )

        now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        owner_token = generate_owner_token()
        owner_hash = hash_owner_token(owner_token)
        raw_pw = str(body.get("password") or "").strip()
        pw_hash = hash_password(raw_pw) if len(raw_pw) >= 6 else None
        cfg = sanitize_config_patch(body.get("config"), default_tree_config(handle))
        meta = {
            "handle": handle,
            "ownerTokenHash": owner_hash,
            **({"passwordHash": pw_hash} if pw_hash else {}),
            "oauthBindings": [
                {
                    "provider": identity["provider"],
                    "subjectHash": identity["subHash"],
                    "linkedAt": now_iso,
                }
            ],
            "config": cfg,
            "createdAt": now_iso,
            "updatedAt": now_iso,
        }
        created = await create_tree_if_absent(meta)
        if not created:
            return JSONResponse({"ok": False, "error": f"@{handle} is already taken."}, status_code=409)
        await bind_oauth_account(handle, identity["provider"], identity["subHash"])

        sess = derive_owner_session_token(handle, owner_hash, pw_hash or "")
        res = JSONResponse(
            {
                "ok": True,
                "handle": handle,
                "created": True,
                "hasPassword": bool(pw_hash),
                "linkedProviders": [identity["provider"]],
                "config": cfg,
                "messages": [],
            },
            status_code=201,
            headers={"Cache-Control": "no-store"},
        )
        set_owner_cookie(res, handle, sess)
        return res

    return JSONResponse({"ok": False, "error": "Invalid action."}, status_code=400)


@router.post("/api/trees/{handle}/oauth")
async def bind_existing_tree_oauth(handle: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)

    # SECURITY INVARIANT: must prove ownership via current owner cookie BEFORE linking Google
    meta = await get_tree_meta(clean)
    cookie_token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        cookie_token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse(
            {"ok": False, "error": "Owner authentication required before linking Google."},
            status_code=401,
            headers={"Cache-Control": "no-store"},
        )

    identity = get_verified_oauth_session(request)
    if not identity:
        return JSONResponse(
            {"ok": False, "error": "Active Google sign-in session required."},
            status_code=401,
            headers={"Cache-Control": "no-store"},
        )

    updated = await bind_oauth_account(clean, identity["provider"], identity["subHash"])
    if not updated:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    return JSONResponse(
        {
            "ok": True,
            "handle": clean,
            "linkedProviders": [b["provider"] for b in updated.get("oauthBindings", [])],
        },
        headers={"Cache-Control": "no-store"},
    )


@router.delete("/api/trees/{handle}/oauth")
async def disconnect_tree_oauth(handle: str, request: Request) -> JSONResponse:
    ok_origin, err = assert_same_origin(request)
    if not ok_origin:
        return JSONResponse({"ok": False, "error": err}, status_code=403)
    clean = parse_handle(handle)
    if not clean:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)

    meta = await get_tree_meta(clean)
    cookie_token = get_owner_token_from_request(request, clean)
    if not meta or not verify_owner_token(
        cookie_token, meta.get("ownerTokenHash", ""), clean, meta.get("passwordHash", "")
    ):
        return JSONResponse(
            {"ok": False, "error": "Owner authentication required."},
            status_code=401,
            headers={"Cache-Control": "no-store"},
        )

    provider = "google"
    try:
        body = await request.json()
        if body.get("provider") == "facebook":
            provider = "facebook"
    except Exception:
        pass

    updated = await unbind_oauth_account(clean, provider)
    if not updated:
        return JSONResponse({"ok": False, "error": "Tree not found."}, status_code=404)
    return JSONResponse(
        {
            "ok": True,
            "handle": clean,
            "linkedProviders": [b["provider"] for b in updated.get("oauthBindings", [])],
        },
        headers={"Cache-Control": "no-store"},
    )
