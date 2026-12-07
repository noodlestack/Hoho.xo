from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time
from typing import Any
from urllib.parse import urlparse

import httpx
from fastapi import Request

OWNER_COOKIE_PREFIX = "hoho_owner_"


def is_production_runtime() -> bool:
    return (
        os.environ.get("VERCEL") == "1"
        or os.environ.get("VERCEL_ENV") == "production"
        or os.environ.get("NODE_ENV") == "production"
    )


def get_session_signing_secret() -> str:
    for key in ("HOHO_SESSION_SECRET", "BETTER_AUTH_SECRET", "HOHO_IP_SALT"):
        val = os.environ.get(key, "").strip()
        if val:
            return val
    if is_production_runtime():
        raise RuntimeError("Missing HOHO_SESSION_SECRET / BETTER_AUTH_SECRET in production.")
    return "hoho-xo-dev-session-secret"


def get_ip_salt() -> str:
    val = os.environ.get("HOHO_IP_SALT", "").strip() or os.environ.get("BETTER_AUTH_SECRET", "").strip()
    if val:
        return val
    if is_production_runtime():
        raise RuntimeError("Missing HOHO_IP_SALT in production.")
    return "hoho-xo-dev-ip-salt"


def generate_owner_token() -> str:
    return secrets.token_hex(24)


def hash_owner_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def hash_oauth_subject(provider: str, subject_id: str) -> str:
    """Derives an opaque HMAC-SHA256 digest of an OAuth subject ID (`sub`)."""
    return hmac.new(
        get_session_signing_secret().encode("utf-8"),
        f"oauth:{provider}:{subject_id.strip()}".encode(),
        hashlib.sha256,
    ).hexdigest()


def hash_password(password: str) -> str:
    """Compatible with existing Node crypto.scryptSync(pw, salt, 64) (`N=16384, r=8, p=1`)."""
    salt = secrets.token_hex(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=16384,
        r=8,
        p=1,
        dklen=64,
    ).hex()
    return f"scrypt:{salt}:{derived}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    if not password or not stored_hash or not stored_hash.startswith("scrypt:"):
        return False
    parts = stored_hash.split(":")
    if len(parts) != 3:
        return False
    _, salt, expected_hex = parts
    if not salt or not expected_hex:
        return False
    try:
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt.encode("utf-8"),
            n=16384,
            r=8,
            p=1,
            dklen=64,
        )
        expected = bytes.fromhex(expected_hex)
        return len(derived) > 0 and hmac.compare_digest(derived, expected)
    except ValueError:
        return False


def derive_owner_session_token(handle: str, owner_token_hash: str, password_hash: str = "") -> str:
    mac = hmac.new(
        get_session_signing_secret().encode("utf-8"),
        f"session:{handle}:{owner_token_hash}:{password_hash}".encode(),
        hashlib.sha256,
    ).hexdigest()
    return f"sess_{mac}"


def verify_owner_token(
    token: str | None,
    expected_hash: str,
    handle: str,
    password_hash: str = "",
) -> bool:
    if not token or not expected_hash:
        return False
    if token.startswith("sess_"):
        expected = derive_owner_session_token(handle, expected_hash, password_hash)
        return hmac.compare_digest(token.encode("utf-8"), expected.encode("utf-8"))
    actual_hash = hash_owner_token(token)
    return hmac.compare_digest(actual_hash.encode("utf-8"), expected_hash.encode("utf-8"))


def owner_cookie_name(handle: str, secure: bool | None = None) -> str:
    use_host = is_production_runtime() if secure is None else secure
    prefix = "__Host-" if use_host else ""
    return f"{prefix}{OWNER_COOKIE_PREFIX}{handle}"


def get_owner_token_from_request(request: Request, handle: str) -> str | None:
    for name in (f"__Host-{OWNER_COOKIE_PREFIX}{handle}", f"{OWNER_COOKIE_PREFIX}{handle}"):
        val = request.cookies.get(name)
        if val and val.strip():
            return val.strip()
    return None


def set_owner_cookie(response: Any, handle: str, token: str) -> None:
    secure = is_production_runtime()
    response.set_cookie(
        key=owner_cookie_name(handle, secure),
        value=token,
        max_age=60 * 60 * 24 * 180,
        httponly=True,
        secure=secure,
        samesite="lax",
        path="/",
    )


def clear_owner_cookie(response: Any, handle: str) -> None:
    secure = is_production_runtime()
    for name in {owner_cookie_name(handle, True), owner_cookie_name(handle, False)}:
        response.delete_cookie(
            key=name,
            path="/",
            httponly=True,
            secure=secure if name.startswith("__Host-") else False,
            samesite="lax",
        )


def clear_all_owner_cookies(request: Request, response: Any) -> None:
    secure = is_production_runtime()
    for key in list(request.cookies.keys()):
        if key.startswith(OWNER_COOKIE_PREFIX) or key.startswith(f"__Host-{OWNER_COOKIE_PREFIX}"):
            response.delete_cookie(
                key=key,
                path="/",
                httponly=True,
                secure=secure if key.startswith("__Host-") else False,
                samesite="lax",
            )


def assert_same_origin(request: Request) -> tuple[bool, str | None]:
    origin = request.headers.get("origin") or ""
    referer = request.headers.get("referer") or ""
    host = (
        request.headers.get("x-forwarded-host")
        or request.headers.get("host")
        or request.url.netloc
        or ""
    ).lower()

    if origin:
        parsed = urlparse(origin)
        if parsed.netloc.lower() != host:
            return False, "Cross-origin request blocked."
        return True, None
    if referer:
        parsed = urlparse(referer)
        if parsed.netloc.lower() != host:
            return False, "Cross-origin request blocked."
        return True, None
    # Allow server-side test clients when Origin/Referer are absent in non-production
    if not is_production_runtime():
        return True, None
    return False, "Missing Origin header."


def get_client_ip_hash(request: Request) -> str:
    proxy_mode = os.environ.get("HOHO_TRUSTED_PROXY", "none").strip().lower()
    raw_ip = "unknown"
    if proxy_mode == "cloudflare":
        raw_ip = request.headers.get("cf-connecting-ip", "").strip() or (
            request.client.host if request.client else "unknown"
        )
    elif proxy_mode == "vercel" or os.environ.get("VERCEL") == "1":
        raw_ip = (
            request.headers.get("x-vercel-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "unknown")
        )
    elif proxy_mode == "xff":
        raw_ip = (
            request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "unknown")
        )
    else:
        raw_ip = request.client.host if request.client else "unknown"
    return hmac.new(
        get_ip_salt().encode("utf-8"),
        raw_ip.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:32]


# In-memory sliding window fallback for dev/tests; Upstash Redis REST used in production (fail-closed)
_MEM_WINDOWS: dict[str, list[float]] = {}


def reset_rate_limits_for_tests() -> None:
    _MEM_WINDOWS.clear()


async def check_rate_limit(
    bucket: str,
    limit: int,
    window_sec: int,
) -> dict[str, Any]:
    kv_url = (
        os.environ.get("UPSTASH_REDIS_REST_URL", "").strip()
        or os.environ.get("KV_REST_API_URL", "").strip()
    )
    kv_token = (
        os.environ.get("UPSTASH_REDIS_REST_TOKEN", "").strip()
        or os.environ.get("KV_REST_API_TOKEN", "").strip()
    )

    if kv_url and kv_token:
        window_slot = int(time.time() // window_sec)
        key = f"hoho:rl:{bucket}:{window_slot}"
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                res = await client.post(
                    f"{kv_url.rstrip('/')}/pipeline",
                    headers={"Authorization": f"Bearer {kv_token}"},
                    json=[["INCR", key], ["EXPIRE", key, window_sec + 5]],
                )
                res.raise_for_status()
                data = res.json()
                count = int(data[0].get("result", 1))
                if count > limit:
                    retry_after = max(1, window_sec - int(time.time() % window_sec))
                    return {"allowed": False, "unavailable": False, "retry_after": retry_after}
                return {"allowed": True, "unavailable": False, "retry_after": 0}
        except Exception:
            if is_production_runtime() or os.environ.get("HOHO_REQUIRE_DURABLE") == "1":
                return {"allowed": False, "unavailable": True, "retry_after": 30}

    now = time.time()
    cutoff = now - window_sec
    hits = [ts for ts in _MEM_WINDOWS.get(bucket, []) if ts > cutoff]
    if len(hits) >= limit:
        retry_after = max(1, int(hits[0] + window_sec - now))
        _MEM_WINDOWS[bucket] = hits
        return {"allowed": False, "unavailable": False, "retry_after": retry_after}
    hits.append(now)
    _MEM_WINDOWS[bucket] = hits
    return {"allowed": True, "unavailable": False, "retry_after": 0}
