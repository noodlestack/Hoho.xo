from __future__ import annotations

import json
import os
from datetime import date
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, PlainTextResponse, Response
from fastapi.templating import Jinja2Templates

from app.config import (
    ENVIRONMENTS,
    ORNAMENT_COLORS,
    ORNAMENT_TYPES,
    OWNER_PROMPT_PRESETS,
    SPOTIFY_PRESETS,
    STATIONERY_THEMES,
    TREE_SHAPES,
    TREE_THEMES,
    TREE_TOPPERS,
    VISITOR_IDEA_PROMPTS,
    WAX_SEALS,
    default_tree_config,
    get_ga_measurement_id,
    get_kofi_url,
    get_site_origin,
    get_support_links,
    parse_handle,
)
from app.og_and_qr import render_og_image_png
from app.store import get_tree_meta, list_messages, to_public_tree_data

BASE_DIR = Path(__file__).resolve().parent.parent
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))

router = APIRouter()


def _days_to_christmas() -> int:
    today = date.today()
    target = date(today.year, 12, 25)
    if today > target:
        target = date(today.year + 1, 12, 25)
    return (target - today).days


def _common_bootstrap(
    mode: str, handle: str = "", public_tree: dict[str, Any] | None = None
) -> dict[str, Any]:
    return {
        "mode": mode,
        "handle": handle,
        "publicTree": public_tree,
        "themes": TREE_THEMES,
        "toppers": list(TREE_TOPPERS),
        "shapes": list(TREE_SHAPES),
        "environments": ENVIRONMENTS,
        "spotifyPresets": SPOTIFY_PRESETS,
        "stationeryThemes": STATIONERY_THEMES,
        "waxSeals": WAX_SEALS,
        "ornamentTypes": ORNAMENT_TYPES,
        "ornamentColors": ORNAMENT_COLORS,
        "ownerPrompts": OWNER_PROMPT_PRESETS,
        "visitorPrompts": VISITOR_IDEA_PROMPTS,
        "daysToChristmas": _days_to_christmas(),
        "kofiUrl": get_kofi_url(),
        "supportLinks": get_support_links(),
    }


@router.get("/", response_class=HTMLResponse)
async def home_page(request: Request) -> HTMLResponse:
    origin = get_site_origin()
    bootstrap = _common_bootstrap("studio")
    return templates.TemplateResponse(
        request,
        "experience.html",
        {
            "title": "Hoho.xo",
            "description": "Plant your pixel holiday tree. Share one QR or bio link. Unfold secret letters on Christmas.",
            "canonical_url": origin,
            "og_image": f"{origin}/opengraph-image",
            "noindex": False,
            "google_verification": os.environ.get("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", ""),
            "ga_measurement_id": get_ga_measurement_id(),
            "mode": "studio",
            "handle": "",
            "public_tree": None,
            "bootstrap_json": json.dumps(bootstrap).replace("</", "<\\/"),
            "default_config": default_tree_config(""),
            "themes_list": list(TREE_THEMES.values()),
            "ornament_types": ORNAMENT_TYPES,
            "days_to_christmas": _days_to_christmas(),
            "support_links": get_support_links(),
        },
    )


@router.get("/t/{handle}", response_class=HTMLResponse)
async def visitor_tree_page(handle: str, request: Request) -> HTMLResponse:
    clean = parse_handle(handle)
    origin = get_site_origin()
    if not clean:
        return templates.TemplateResponse(
            request,
            "404.html",
            {
                "title": "Tree Not Found — Hoho.xo",
                "description": "This holiday tree hasn't been planted yet.",
                "canonical_url": f"{origin}/",
                "og_image": f"{origin}/opengraph-image",
                "noindex": True,
            },
            status_code=404,
        )
    meta = await get_tree_meta(clean)
    if not meta:
        return templates.TemplateResponse(
            request,
            "404.html",
            {
                "title": "Tree Not Found — Hoho.xo",
                "description": "This holiday tree hasn't been planted yet.",
                "canonical_url": f"{origin}/",
                "og_image": f"{origin}/opengraph-image",
                "noindex": True,
            },
            status_code=404,
        )
    msgs = await list_messages(clean)
    public_tree = to_public_tree_data(clean, meta, msgs)
    origin = get_site_origin()
    display = public_tree["config"].get("displayName") or f"@{clean}"
    prompt = public_tree["config"].get("prompt") or OWNER_PROMPT_PRESETS[0]
    bootstrap = _common_bootstrap("visitor", clean, public_tree)
    return templates.TemplateResponse(
        request,
        "experience.html",
        {
            "title": f"{display} (@{clean}) — Hoho.xo",
            "description": prompt,
            "canonical_url": f"{origin}/t/{clean}",
            "og_image": f"{origin}/t/{clean}/opengraph-image",
            "noindex": public_tree["config"].get("privacyMode") != "public",
            "google_verification": "",
            "ga_measurement_id": get_ga_measurement_id(),
            "mode": "visitor",
            "handle": clean,
            "public_tree": public_tree,
            "bootstrap_json": json.dumps(bootstrap).replace("</", "<\\/"),
            "default_config": public_tree["config"],
            "themes_list": list(TREE_THEMES.values()),
            "ornament_types": ORNAMENT_TYPES,
            "days_to_christmas": _days_to_christmas(),
            "support_links": get_support_links(),
        },
    )


@router.get("/privacy", response_class=HTMLResponse)
async def privacy_page(request: Request) -> HTMLResponse:
    origin = get_site_origin()
    return templates.TemplateResponse(
        request,
        "privacy.html",
        {
            "title": "Privacy Notice — Hoho.xo",
            "description": "How Hoho.xo protects visitor anonymity, salted IP hashes, HttpOnly cookies, and optional Google recovery.",
            "canonical_url": f"{origin}/privacy",
            "og_image": f"{origin}/opengraph-image",
            "noindex": False,
        },
    )


@router.get("/terms", response_class=HTMLResponse)
async def terms_page(request: Request) -> HTMLResponse:
    origin = get_site_origin()
    return templates.TemplateResponse(
        request,
        "terms.html",
        {
            "title": "Terms of Service — Hoho.xo",
            "description": "Hoho.xo terms of use, acceptable anonymous messaging rules, and owner account controls.",
            "canonical_url": f"{origin}/terms",
            "og_image": f"{origin}/opengraph-image",
            "noindex": False,
        },
    )


@router.get("/opengraph-image")
async def root_og_image() -> Response:
    png = render_og_image_png()
    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400"},
    )


@router.get("/t/{handle}/opengraph-image")
async def tree_og_image(handle: str) -> Response:
    clean = parse_handle(handle)
    meta = await get_tree_meta(clean) if clean else None
    msgs = await list_messages(clean) if (clean and meta) else []
    pub = to_public_tree_data(clean or "tree", meta, msgs)
    png = render_og_image_png(
        handle=clean,
        prompt=pub["config"].get("prompt"),
        theme_id=pub["config"].get("themeId", "fairy"),
        ornament_count=pub["totalVisible"],
    )
    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "public, s-maxage=60, stale-while-revalidate=300"},
    )


@router.get("/robots.txt", response_class=PlainTextResponse)
async def robots_txt() -> PlainTextResponse:
    origin = get_site_origin()
    body = (
        "User-agent: *\n"
        "Allow: /\n"
        "Allow: /privacy\n"
        "Allow: /terms\n"
        "Disallow: /api/\n"
        "Disallow: /dev/\n"
        f"Sitemap: {origin}/sitemap.xml\n"
    )
    return PlainTextResponse(body)


@router.get("/sitemap.xml")
async def sitemap_xml() -> Response:
    origin = get_site_origin()
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"  <url><loc>{origin}/</loc><priority>1.0</priority></url>\n"
        f"  <url><loc>{origin}/privacy</loc><priority>0.4</priority></url>\n"
        f"  <url><loc>{origin}/terms</loc><priority>0.4</priority></url>\n"
        "</urlset>\n"
    )
    return Response(content=xml, media_type="application/xml")
