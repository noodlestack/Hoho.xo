from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from app.config import get_ga_measurement_id
from app.oauth import router as oauth_router
from app.routes_api import router as api_router
from app.routes_pages import router as pages_router

BASE_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = BASE_DIR / "public"
MAX_JSON_BODY_BYTES = 32 * 1024


def build_csp_header() -> str:
    ga_enabled = bool(get_ga_measurement_id())
    script_src = (
        "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com"
        if ga_enabled
        else "script-src 'self' 'unsafe-inline'"
    )
    connect_src = (
        "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com"
        if ga_enabled
        else "connect-src 'self'"
    )
    img_src = (
        "img-src 'self' data: blob: https://www.google-analytics.com https://www.googletagmanager.com"
        if ga_enabled
        else "img-src 'self' data: blob:"
    )
    return "; ".join(
        [
            "default-src 'self'",
            script_src,
            "style-src 'self' 'unsafe-inline'",
            img_src,
            "media-src 'self' data: blob:",
            "font-src 'self' data:",
            connect_src,
            "frame-src 'self' https://open.spotify.com",
            "worker-src 'self' blob:",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
        ]
    )


app = FastAPI(title="Hoho.xo", docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    if request.method in ("POST", "PATCH", "PUT"):
        cl = request.headers.get("content-length")
        if cl and cl.isdigit() and int(cl) > MAX_JSON_BODY_BYTES:
            return JSONResponse(
                {"ok": False, "error": "Request payload is too large."},
                status_code=413,
                headers={"Cache-Control": "no-store"},
            )
    response: Response = await call_next(request)
    response.headers.setdefault("Content-Security-Policy", build_csp_header())
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    response.headers.setdefault(
        "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
    )
    return response


# Serve root-level PWA / favicon files cleanly
@app.get("/manifest.webmanifest")
async def serve_manifest() -> FileResponse:
    return FileResponse(PUBLIC_DIR / "manifest.webmanifest", media_type="application/manifest+json")


@app.get("/sw.js")
async def serve_sw() -> FileResponse:
    return FileResponse(
        PUBLIC_DIR / "sw.js",
        media_type="application/javascript",
        headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
    )


@app.get("/icon.svg")
async def serve_icon() -> FileResponse:
    return FileResponse(PUBLIC_DIR / "icon.svg", media_type="image/svg+xml")


app.include_router(oauth_router)
app.include_router(api_router)
app.include_router(pages_router)

# Mount self-hosted static assets (`public/{css,js,fonts,audio,icons,assets}`)
for folder in ("css", "js", "fonts", "audio", "icons", "assets"):
    folder_path = PUBLIC_DIR / folder
    if folder_path.exists():
        app.mount(f"/{folder}", StaticFiles(directory=str(folder_path)), name=folder)
