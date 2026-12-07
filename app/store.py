from __future__ import annotations

import json
import os
import tempfile
import threading
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

from app.config import default_tree_config, parse_handle

KEY_PREFIX = "hoho:v2"
MAX_MESSAGES_DEFAULT = 1000
_FILE_LOCK = threading.Lock()


def get_max_messages_per_tree() -> int:
    try:
        val = int(os.environ.get("HOHO_MAX_MESSAGES_PER_TREE", str(MAX_MESSAGES_DEFAULT)))
        return max(10, min(5000, val))
    except ValueError:
        return MAX_MESSAGES_DEFAULT


def _kv_credentials() -> tuple[str, str]:
    url = (
        os.environ.get("UPSTASH_REDIS_REST_URL", "").strip()
        or os.environ.get("KV_REST_API_URL", "").strip()
    )
    token = (
        os.environ.get("UPSTASH_REDIS_REST_TOKEN", "").strip()
        or os.environ.get("KV_REST_API_TOKEN", "").strip()
    )
    return url.rstrip("/"), token


def is_kv_configured() -> bool:
    url, token = _kv_credentials()
    return bool(url and token)


def is_storage_configured_for_runtime() -> bool:
    if is_kv_configured():
        return True
    if os.environ.get("VERCEL") == "1" or os.environ.get("HOHO_REQUIRE_DURABLE") == "1":
        return False
    return True


def _store_file_path() -> Path:
    custom = os.environ.get("HOHO_STORE_FILE", "").strip()
    if custom:
        return Path(custom)
    return Path(tempfile.gettempdir()) / "hoho-xo-py-store.json"


def _read_local_db() -> dict[str, Any]:
    path = _store_file_path()
    if not path.exists():
        return {"trees": {}, "messages": {}, "oauth": {}}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {"trees": {}, "messages": {}, "oauth": {}}


def _write_local_db(db: dict[str, Any]) -> None:
    path = _store_file_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(db, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


async def _kv_pipeline(commands: list[list[Any]]) -> list[Any]:
    url, token = _kv_credentials()
    async with httpx.AsyncClient(timeout=6.0) as client:
        res = await client.post(
            f"{url}/pipeline",
            headers={"Authorization": f"Bearer {token}"},
            json=commands,
        )
        res.raise_for_status()
        return [item.get("result") for item in res.json()]


async def _kv_cmd(*args: Any) -> Any:
    results = await _kv_pipeline([list(args)])
    return results[0] if results else None


def _tree_key(handle: str) -> str:
    return f"{KEY_PREFIX}:tree:{handle}"


def _msg_ids_key(handle: str) -> str:
    return f"{KEY_PREFIX}:msg_ids:{handle}"


def _msg_key(handle: str, msg_id: str) -> str:
    return f"{KEY_PREFIX}:msg:{handle}:{msg_id}"


def _oauth_key(provider: str, subject_hash: str) -> str:
    return f"{KEY_PREFIX}:oauth:{provider}:{subject_hash}"


def _push_key(handle: str) -> str:
    return f"{KEY_PREFIX}:push:{handle}"


def _decode_json(raw: Any) -> Any:
    if raw is None:
        return None
    if isinstance(raw, (dict, list)):
        return raw
    if isinstance(raw, str):
        try:
            return json.loads(raw)
        except Exception:
            return None
    return None


async def get_tree_meta(handle: str) -> dict[str, Any] | None:
    clean = parse_handle(handle)
    if not clean:
        return None
    if is_kv_configured():
        raw = await _kv_cmd("GET", _tree_key(clean))
        return _decode_json(raw)
    with _FILE_LOCK:
        return _read_local_db().get("trees", {}).get(clean)


async def create_tree_if_absent(meta: dict[str, Any]) -> bool:
    handle = meta["handle"]
    if is_kv_configured():
        res = await _kv_cmd("SET", _tree_key(handle), json.dumps(meta), "NX")
        return res == "OK"
    with _FILE_LOCK:
        db = _read_local_db()
        if handle in db.setdefault("trees", {}):
            return False
        db["trees"][handle] = meta
        db.setdefault("messages", {}).setdefault(handle, [])
        _write_local_db(db)
        return True


async def save_tree_meta(meta: dict[str, Any]) -> dict[str, Any]:
    meta["updatedAt"] = datetime.now(UTC).isoformat()
    handle = meta["handle"]
    if is_kv_configured():
        await _kv_cmd("SET", _tree_key(handle), json.dumps(meta))
        return meta
    with _FILE_LOCK:
        db = _read_local_db()
        db.setdefault("trees", {})[handle] = meta
        _write_local_db(db)
        return meta


def _is_message_active(m: dict[str, Any], *, include_deleted: bool = False) -> bool:
    if not include_deleted and m.get("deletedAt"):
        return False
    exp = m.get("expiresAt")
    if exp:
        try:
            if datetime.fromisoformat(str(exp)) <= datetime.now(UTC):
                return False
        except ValueError:
            pass
    return True


async def list_messages(handle: str, *, include_deleted: bool = False) -> list[dict[str, Any]]:
    clean = parse_handle(handle)
    if not clean:
        return []
    if is_kv_configured():
        ids = await _kv_cmd("LRANGE", _msg_ids_key(clean), 0, -1)
        if not ids:
            return []
        raw_items = await _kv_pipeline([["GET", _msg_key(clean, mid)] for mid in ids])
        msgs = [
            m
            for m in (_decode_json(r) for r in raw_items)
            if isinstance(m, dict) and _is_message_active(m, include_deleted=include_deleted)
        ]
        msgs.sort(key=lambda m: int(m.get("seq", 0)), reverse=True)
        return msgs
    with _FILE_LOCK:
        raw_msgs = list(_read_local_db().get("messages", {}).get(clean, []))
        msgs = [m for m in raw_msgs if _is_message_active(m, include_deleted=include_deleted)]
        msgs.sort(key=lambda m: int(m.get("seq", 0)), reverse=True)
        return msgs


async def append_audit_event(handle: str, event_type: str, target_id: str | None = None) -> dict[str, Any]:
    """Append a privacy-safe audit record (timestamps & IDs only; never raw IP or letter body)."""
    event = {
        "id": f"evt_{int(time.time() * 1000)}_{os.urandom(3).hex()}",
        "eventType": event_type,
        "targetId": target_id,
        "createdAt": datetime.now(UTC).isoformat(),
    }
    if is_kv_configured():
        key = f"{KEY_PREFIX}:audit:{handle}"
        await _kv_pipeline([["LPUSH", key, json.dumps(event)], ["LTRIM", key, 0, 199]])
        return event
    with _FILE_LOCK:
        db = _read_local_db()
        arr = db.setdefault("audit", {}).setdefault(handle, [])
        arr.insert(0, event)
        db["audit"][handle] = arr[:200]
        _write_local_db(db)
        return event


async def list_audit_events(handle: str) -> list[dict[str, Any]]:
    if is_kv_configured():
        raw = await _kv_cmd("LRANGE", f"{KEY_PREFIX}:audit:{handle}", 0, 199) or []
        return [e for e in (_decode_json(r) for r in raw) if isinstance(e, dict)]
    with _FILE_LOCK:
        return list(_read_local_db().get("audit", {}).get(handle, []))


async def append_message(handle: str, msg: dict[str, Any]) -> dict[str, Any]:
    if is_kv_configured():
        existing_ids = await _kv_cmd("LRANGE", _msg_ids_key(handle), 0, -1) or []
        seq = len(existing_ids) + 1
        msg["seq"] = seq
        await _kv_pipeline(
            [
                ["SET", _msg_key(handle, msg["id"]), json.dumps(msg)],
                ["RPUSH", _msg_ids_key(handle), msg["id"]],
            ]
        )
        return msg
    with _FILE_LOCK:
        db = _read_local_db()
        arr = db.setdefault("messages", {}).setdefault(handle, [])
        msg["seq"] = len(arr) + 1
        arr.append(msg)
        _write_local_db(db)
        return msg


async def update_message(
    handle: str, msg_id: str, patch: dict[str, Any]
) -> dict[str, Any] | None:
    if is_kv_configured():
        cur = _decode_json(await _kv_cmd("GET", _msg_key(handle, msg_id)))
        if not isinstance(cur, dict):
            return None
        cur.update(patch)
        await _kv_cmd("SET", _msg_key(handle, msg_id), json.dumps(cur))
        return cur
    with _FILE_LOCK:
        db = _read_local_db()
        arr = db.get("messages", {}).get(handle, [])
        for idx, item in enumerate(arr):
            if item.get("id") == msg_id:
                item.update(patch)
                arr[idx] = item
                _write_local_db(db)
                return item
        return None


async def delete_message(handle: str, msg_id: str) -> bool:
    if is_kv_configured():
        removed = await _kv_pipeline(
            [
                ["DEL", _msg_key(handle, msg_id)],
                ["LREM", _msg_ids_key(handle), 0, msg_id],
            ]
        )
        return bool(removed and removed[0])
    with _FILE_LOCK:
        db = _read_local_db()
        arr = db.get("messages", {}).get(handle, [])
        new_arr = [m for m in arr if m.get("id") != msg_id]
        if len(new_arr) == len(arr):
            return False
        db["messages"][handle] = new_arr
        _write_local_db(db)
        return True


async def mark_all_messages_read(handle: str) -> int:
    now = datetime.now(UTC).isoformat()
    msgs = await list_messages(handle)
    updated = 0
    for m in msgs:
        if not m.get("readAt"):
            await update_message(handle, m["id"], {"readAt": now})
            updated += 1
    return updated


async def bind_oauth_account(
    handle: str, provider: str, subject_hash: str
) -> dict[str, Any] | None:
    meta = await get_tree_meta(handle)
    if not meta:
        return None
    now = datetime.now(UTC).isoformat()
    bindings: list[dict[str, Any]] = [
        b for b in meta.get("oauthBindings", []) if b.get("provider") != provider
    ]
    bindings.append({"provider": provider, "subjectHash": subject_hash, "linkedAt": now})
    meta["oauthBindings"] = bindings
    await save_tree_meta(meta)

    if is_kv_configured():
        await _kv_cmd("SADD", _oauth_key(provider, subject_hash), handle)
    else:
        with _FILE_LOCK:
            db = _read_local_db()
            bucket = db.setdefault("oauth", {}).setdefault(f"{provider}:{subject_hash}", [])
            if handle not in bucket:
                bucket.append(handle)
            _write_local_db(db)
    return meta


async def unbind_oauth_account(handle: str, provider: str) -> dict[str, Any] | None:
    meta = await get_tree_meta(handle)
    if not meta:
        return None
    old_hashes = [
        b.get("subjectHash")
        for b in meta.get("oauthBindings", [])
        if b.get("provider") == provider and b.get("subjectHash")
    ]
    remaining = [b for b in meta.get("oauthBindings", []) if b.get("provider") != provider]
    if remaining:
        meta["oauthBindings"] = remaining
    else:
        meta.pop("oauthBindings", None)
    await save_tree_meta(meta)

    if is_kv_configured():
        if old_hashes:
            await _kv_pipeline([["SREM", _oauth_key(provider, h), handle] for h in old_hashes])
    else:
        with _FILE_LOCK:
            db = _read_local_db()
            for h in old_hashes:
                key = f"{provider}:{h}"
                if key in db.get("oauth", {}):
                    db["oauth"][key] = [x for x in db["oauth"][key] if x != handle]
            _write_local_db(db)
    return meta


async def find_handles_by_oauth(provider: str, subject_hash: str) -> list[str]:
    if is_kv_configured():
        members = await _kv_cmd("SMEMBERS", _oauth_key(provider, subject_hash)) or []
        return sorted(str(m) for m in members)
    with _FILE_LOCK:
        db = _read_local_db()
        return sorted(db.get("oauth", {}).get(f"{provider}:{subject_hash}", []))


async def delete_tree_and_data(handle: str) -> bool:
    meta = await get_tree_meta(handle)
    if not meta:
        return False
    bindings = meta.get("oauthBindings", [])

    if is_kv_configured():
        ids = await _kv_cmd("LRANGE", _msg_ids_key(handle), 0, -1) or []
        cmds: list[list[Any]] = [
            ["DEL", _tree_key(handle)],
            ["DEL", _msg_ids_key(handle)],
            ["DEL", _push_key(handle)],
            ["DEL", f"{KEY_PREFIX}:audit:{handle}"],
        ]
        for mid in ids:
            cmds.append(["DEL", _msg_key(handle, mid)])
        for b in bindings:
            if b.get("provider") and b.get("subjectHash"):
                cmds.append(["SREM", _oauth_key(b["provider"], b["subjectHash"]), handle])
        await _kv_pipeline(cmds)
        return True

    with _FILE_LOCK:
        db = _read_local_db()
        db.get("trees", {}).pop(handle, None)
        db.get("messages", {}).pop(handle, None)
        db.get("audit", {}).pop(handle, None)
        for b in bindings:
            key = f"{b.get('provider')}:{b.get('subjectHash')}"
            if key in db.get("oauth", {}):
                db["oauth"][key] = [x for x in db["oauth"][key] if x != handle]
        _write_local_db(db)
        return True


def _milk_key() -> str:
    return f"{KEY_PREFIX}:milk_supporters"


async def list_milk_supporters() -> list[dict[str, Any]]:
    if is_kv_configured():
        raw = await _kv_cmd("LRANGE", _milk_key(), 0, 49)
        if not isinstance(raw, list):
            return []
        out: list[dict[str, Any]] = []
        for item in raw:
            dec = _decode_json(item)
            if isinstance(dec, dict):
                out.append(dec)
        return out
    with _FILE_LOCK:
        items = _read_local_db().get("milk_supporters", [])
        return list(items[:50]) if isinstance(items, list) else []


async def append_milk_supporter(name: str, cups: int, message: str = "") -> dict[str, Any]:
    entry = {
        "name": (name or "Kind Friend").strip()[:40] or "Kind Friend",
        "cups": max(1, min(99, int(cups))),
        "message": (message or "").strip()[:120],
        "at": datetime.now(UTC).isoformat(),
    }
    if is_kv_configured():
        await _kv_pipeline([["LPUSH", _milk_key(), json.dumps(entry)], ["LTRIM", _milk_key(), 0, 49]])
        return entry
    with _FILE_LOCK:
        db = _read_local_db()
        lst = db.setdefault("milk_supporters", [])
        lst.insert(0, entry)
        db["milk_supporters"] = lst[:50]
        _write_local_db(db)
        return entry


def to_public_tree_data(
    handle: str, meta: dict[str, Any] | None, messages: list[dict[str, Any]]
) -> dict[str, Any]:
    """Strict privacy boundary: never exposes message bodies, readAt timestamps, or mutedWords."""
    if not meta:
        cfg = default_tree_config(handle)
        cfg["mutedWords"] = ""
        cfg.pop("inviteCode", None)
        cfg["requiresInviteCode"] = False
        return {
            "handle": handle,
            "claimed": False,
            "config": cfg,
            "ornaments": [],
            "totalVisible": 0,
        }

    visible = [m for m in messages if m.get("status", "visible") == "visible"]
    ornaments = [
        {
            "id": m["id"],
            "seq": m.get("seq", idx + 1),
            "ornamentType": int(m.get("ornamentType", 0)),
            "colorIdx": int(m.get("colorIdx", 0)),
            "seed": int(m.get("seed", int(time.time()))),
            "status": "visible",
            "readAt": None,
            "createdAt": m.get("createdAt", ""),
        }
        for idx, m in enumerate(visible[:100])
    ]
    safe_cfg = dict(meta.get("config") or default_tree_config(handle))
    safe_cfg["mutedWords"] = ""
    requires_invite = bool(safe_cfg.get("privacyMode") == "invite" and safe_cfg.get("inviteCode"))
    safe_cfg.pop("inviteCode", None)
    safe_cfg["requiresInviteCode"] = requires_invite
    return {
        "handle": handle,
        "claimed": bool(meta.get("ownerTokenHash")),
        "config": safe_cfg,
        "ornaments": ornaments,
        "totalVisible": len(visible),
    }
