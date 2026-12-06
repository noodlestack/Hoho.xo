from __future__ import annotations

import os
import re
from typing import Any

HANDLE_RE = re.compile(r"^[a-z0-9_]{3,20}$")
IG_HANDLE_RE = re.compile(r"^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$")
RESERVED_HANDLES = frozenset(
    {
        "api",
        "auth",
        "admin",
        "dev",
        "health",
        "login",
        "logout",
        "privacy",
        "robots",
        "settings",
        "sitemap",
        "support",
        "terms",
        "t",
        "static",
        "public",
        "audio",
        "fonts",
        "icons",
        "js",
        "css",
    }
)

TREE_THEMES: dict[str, dict[str, Any]] = {
    "classic": {
        "id": "classic",
        "label": "Classic",
        "swatch": "#F5C451",
        "foliage": ["#1A4A36", "#2A6D50", "#3E9B70", "#7EF0B4"],
        "lights": ["#F5C451", "#FFE394", "#FFD166", "#FFF2C2"],
        "garland": "#F5C451",
        "star": "#FFD86B",
        "trunk": "#9B6D4C",
        "qrDark": "#74E39A",
        "qrFinder": "#F5C451",
        "qrModule": "#0F3D28",
        "qrFinderDark": "#8B1D24",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#F2EDE4",
    },
    "fairy": {
        "id": "fairy",
        "label": "Fairy",
        "swatch": "#F6C867",
        "foliage": ["#163F34", "#245F4C", "#36886B", "#7BE7B8"],
        "lights": ["#FFD86B", "#FF9F68", "#FFF0C2", "#F7B267"],
        "garland": "#F6C867",
        "star": "#FFE082",
        "trunk": "#8F6547",
        "qrDark": "#7BE7B8",
        "qrFinder": "#FFD86B",
        "qrModule": "#0E3C2D",
        "qrFinderDark": "#1E6049",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#F6F2E9",
    },
    "pine": {
        "id": "pine",
        "label": "Pine",
        "swatch": "#5BD18B",
        "foliage": ["#103728", "#1B563E", "#2C7E5C", "#6EE7A8"],
        "lights": ["#7EF0B4", "#D7FCE7", "#F5C451", "#A7F3D0"],
        "garland": "#A7F3D0",
        "star": "#FDE68A",
        "trunk": "#8A5E42",
        "qrDark": "#6EE7A8",
        "qrFinder": "#FDE68A",
        "qrModule": "#0D3827",
        "qrFinderDark": "#1B5E42",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#ECFDF5",
    },
    "snow": {
        "id": "snow",
        "label": "Snow",
        "swatch": "#93C5FD",
        "foliage": ["#223A52", "#345778", "#5582AB", "#B8DCFF"],
        "lights": ["#E0F2FE", "#BAE6FD", "#FDE68A", "#FFFFFF"],
        "garland": "#DBEAFE",
        "star": "#F8FAFC",
        "trunk": "#7C6458",
        "qrDark": "#93C5FD",
        "qrFinder": "#F8FAFC",
        "qrModule": "#122B4A",
        "qrFinderDark": "#1E4B7A",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#F8FAFC",
    },
    "midnight": {
        "id": "midnight",
        "label": "Midnight",
        "swatch": "#A5B4FC",
        "foliage": ["#192244", "#28366B", "#40559E", "#93A8F8"],
        "lights": ["#C7D2FE", "#FDE68A", "#93C5FD", "#E0E7FF"],
        "garland": "#A5B4FC",
        "star": "#FDE68A",
        "trunk": "#6F5B54",
        "qrDark": "#A5B4FC",
        "qrFinder": "#FDE68A",
        "qrModule": "#1A2254",
        "qrFinderDark": "#303D8A",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#E0E7FF",
    },
    "blush": {
        "id": "blush",
        "label": "Blush",
        "swatch": "#F9A8D4",
        "foliage": ["#471D35", "#6E2E52", "#9E4677", "#F7A6D0"],
        "lights": ["#FBCFE8", "#FDE68A", "#F9A8D4", "#FFF1F2"],
        "garland": "#FBCFE8",
        "star": "#FDE68A",
        "trunk": "#855852",
        "qrDark": "#F9A8D4",
        "qrFinder": "#FDE68A",
        "qrModule": "#4F1233",
        "qrFinderDark": "#822053",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#FFF1F2",
    },
    "aurora": {
        "id": "aurora",
        "label": "Aurora",
        "swatch": "#5EEAD4",
        "foliage": ["#123A42", "#1B5E68", "#2B939E", "#67E8F9"],
        "lights": ["#5EEAD4", "#C084FC", "#FDE68A", "#A5F3FC"],
        "garland": "#C084FC",
        "star": "#FDE68A",
        "trunk": "#7B6155",
        "qrDark": "#5EEAD4",
        "qrFinder": "#C084FC",
        "qrModule": "#0B3A42",
        "qrFinderDark": "#145D6B",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#ECFEFF",
    },
    "silver": {
        "id": "silver",
        "label": "Silver",
        "swatch": "#CBD5E1",
        "foliage": ["#272E3B", "#404B5E", "#64748B", "#CBD5E1"],
        "lights": ["#F8FAFC", "#E2E8F0", "#FDE68A", "#CBD5E1"],
        "garland": "#E2E8F0",
        "star": "#F8FAFC",
        "trunk": "#78685E",
        "qrDark": "#CBD5E1",
        "qrFinder": "#F8FAFC",
        "qrModule": "#1E2736",
        "qrFinderDark": "#36455E",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#F8FAFC",
    },
    "ember": {
        "id": "ember",
        "label": "Ember",
        "swatch": "#FB923C",
        "foliage": ["#471E16", "#733122", "#A8492E", "#FDBA74"],
        "lights": ["#FDBA74", "#FDE047", "#FB7185", "#FEF08A"],
        "garland": "#FDBA74",
        "star": "#FDE047",
        "trunk": "#7C4D3B",
        "qrDark": "#FB923C",
        "qrFinder": "#FDE047",
        "qrModule": "#4D1712",
        "qrFinderDark": "#8A2B18",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#FFF7ED",
    },
    "mint": {
        "id": "mint",
        "label": "Mint",
        "swatch": "#6EE7B7",
        "foliage": ["#143E35", "#206456", "#31957E", "#86EFAC"],
        "lights": ["#A7F3D0", "#FDE68A", "#F9A8D4", "#D1FAE5"],
        "garland": "#A7F3D0",
        "star": "#FEF08A",
        "trunk": "#85624B",
        "qrDark": "#6EE7B7",
        "qrFinder": "#FEF08A",
        "qrModule": "#0F3D34",
        "qrFinderDark": "#1D6657",
        "qrBg": "#FAF5EB",
        "glyphRamp": "@#%O*+=:-.",
        "snowColor": "#F0FDF4",
    },
}

ORNAMENT_TYPES: list[dict[str, str]] = [
    {"name": "Ruby Bauble", "glyph": "●", "svg": "/assets/ornaments/ornament-red.svg"},
    {"name": "Star", "glyph": "★", "svg": "/assets/ornaments/christmas-star.svg"},
    {"name": "Candy Cane", "glyph": "J", "svg": "/assets/ornaments/candy-cane.svg"},
    {"name": "Jingle Bell", "glyph": "▲", "svg": "/assets/ornaments/jingle-bell.svg"},
    {"name": "Gift Box", "glyph": "■", "svg": "/assets/ornaments/gift-box.svg"},
    {"name": "Snowflake", "glyph": "❄", "svg": "/assets/ornaments/snowflake.svg"},
    {"name": "Gold Bauble", "glyph": "◆", "svg": "/assets/ornaments/ornament-gold.svg"},
    {"name": "Stocking", "glyph": "L", "svg": "/assets/ornaments/red-stocking.svg"},
    {"name": "Wreath", "glyph": "◎", "svg": "/assets/ornaments/wreath.svg"},
    {"name": "Snow Globe", "glyph": "○", "svg": "/assets/ornaments/snow-globe.svg"},
    {"name": "Snowman", "glyph": "☃", "svg": "/assets/ornaments/snowman.svg"},
    {"name": "Gingerbread", "glyph": "웃", "svg": "/assets/ornaments/gingerbread-man.svg"},
    {"name": "Emerald Bauble", "glyph": "♦", "svg": "/assets/ornaments/ornament-green.svg"},
    {"name": "Sapphire Bauble", "glyph": "☾", "svg": "/assets/ornaments/ornament-blue.svg"},
    {"name": "Amethyst Bauble", "glyph": "♣", "svg": "/assets/ornaments/ornament-purple.svg"},
    {"name": "Fairy Lights", "glyph": "✦", "svg": "/assets/ornaments/christmas-lights.svg"},
]

ORNAMENT_COLORS: list[str] = [
    "#F5C451",
    "#F87171",
    "#60A5FA",
    "#34D399",
    "#F472B6",
    "#C084FC",
    "#FB923C",
    "#2DD4BF",
]

TREE_TOPPERS = ("star", "angel", "bow", "snowflake", "crown")
TREE_SHAPES = ("classic", "spire", "wide", "layered")
TREE_SCENERIES = ("aurora", "cabin", "city", "forest", "village", "lake", "hearth", "dusk")
PRIVACY_MODES = ("private", "invite", "public")

STATIONERY_THEMES: list[dict[str, str]] = [
    {"id": "cotton", "label": "Warm Cotton", "bg": "#FAF5EB", "ink": "#181B24", "top": "#C53B41", "bottom": "#2A6D50"},
    {"id": "pine", "label": "Midnight Pine", "bg": "#111D19", "ink": "#F6F2E9", "top": "#E8BE5A", "bottom": "#3E9B70"},
    {"id": "kraft", "label": "Vintage Kraft", "bg": "#EFE2C8", "ink": "#2A2016", "top": "#8F5A32", "bottom": "#2A6D50"},
    {"id": "frost", "label": "Frosted Sky", "bg": "#EDF4FC", "ink": "#142136", "top": "#5582AB", "bottom": "#1E3A5F"},
    {"id": "berry", "label": "Holly Berry", "bg": "#FDF1F2", "ink": "#2A1519", "top": "#B91C1C", "bottom": "#166534"},
    {"id": "gold", "label": "Candle Gold", "bg": "#FBF5E2", "ink": "#241D12", "top": "#CA8A04", "bottom": "#854D0E"},
]
STATIONERY_THEME_IDS = frozenset(t["id"] for t in STATIONERY_THEMES)

WAX_SEALS: list[dict[str, str]] = [
    {"id": "star", "label": "North Star", "mark": "✦"},
    {"id": "heart", "label": "Warm Heart", "mark": "♥"},
    {"id": "snow", "label": "Snowflake", "mark": "❄"},
    {"id": "pine", "label": "Evergreen", "mark": "▲"},
]
WAX_SEAL_IDS = frozenset(w["id"] for w in WAX_SEALS)

ENVIRONMENTS: list[dict[str, str]] = [
    {"id": "aurora", "label": "Arctic Aurora", "desc": "Full moon, northern lights & alpine ridge"},
    {"id": "cabin", "label": "Timber Cabin", "desc": "Warm cottage windows & chimney smoke"},
    {"id": "city", "label": "Midnight City", "desc": "Twinkling skyline & rooftop snowfall"},
    {"id": "forest", "label": "Pine Forest", "desc": "Deep evergreen clearing & sleigh flyover"},
    {"id": "village", "label": "Snowglobe", "desc": "Glass snowglobe rim & alpine chalets"},
    {"id": "lake", "label": "Frozen Lake", "desc": "Mirror-ice reflection under the stars"},
    {"id": "hearth", "label": "Cozy Hearth", "desc": "Candlelit fireplace & living-room glow"},
    {"id": "dusk", "label": "Sakura Dusk", "desc": "Rose-amber twilight & floating lanterns"},
]

SPOTIFY_URL_RE = re.compile(
    r"^https?://open\.spotify\.com/(?:intl-[a-z]{2}/)?(track|album|playlist)/([A-Za-z0-9]{10,40})"
)

SPOTIFY_PRESETS: list[dict[str, str]] = [
    {
        "title": "All I Want for Christmas Is You",
        "artist": "Mariah Carey",
        "url": "https://open.spotify.com/track/0bYg9bo50gSsH3LtXe2SQn",
    },
    {
        "title": "Last Christmas",
        "artist": "Wham!",
        "url": "https://open.spotify.com/track/2FRnf9qhLbvw8fu4IBXx78",
    },
    {
        "title": "Snowman",
        "artist": "Sia",
        "url": "https://open.spotify.com/track/7uoFMmxln0GPXQ0AcCBXRq",
    },
    {
        "title": "Christmas Tree Farm",
        "artist": "Taylor Swift",
        "url": "https://open.spotify.com/track/2mvabkN1i2gLnGAPUVdwek",
    },
    {
        "title": "Cozy Christmas Jazz",
        "artist": "Holiday Instrumental Playlist",
        "url": "https://open.spotify.com/playlist/37i9dQZF1DX6R7QUWePReA",
    },
]


def parse_spotify_url(raw: Any) -> dict[str, str] | None:
    if not isinstance(raw, str):
        return None
    m = SPOTIFY_URL_RE.match(raw.strip())
    if not m:
        return None
    kind, sid = m.group(1), m.group(2)
    return {
        "kind": kind,
        "id": sid,
        "canonicalUrl": f"https://open.spotify.com/{kind}/{sid}",
        "embedUrl": f"https://open.spotify.com/embed/{kind}/{sid}?utm_source=generator&theme=0",
    }

OWNER_PROMPT_PRESETS: list[str] = [
    "Paskong chika o confession — hang it on my tree.",
    "One honest thing you never got to tell me this year.",
    "Leave an anonymous holiday wish before December 25.",
    "Best memory with me this year? Hang it as an ornament.",
    "Hot take or secret compliment — 100% anonymous.",
]

VISITOR_IDEA_PROMPTS: list[str] = [
    "Paskong confession: matagal ko nang gustong sabihin na...",
    "My favorite memory with you this year was...",
    "One thing I admire about you that I rarely say out loud:",
    "Wishing you the softest, warmest Christmas ahead!",
    "You honestly made my year brighter because...",
]


def parse_handle(raw: str | None) -> str | None:
    if not raw or not isinstance(raw, str):
        return None
    cleaned = raw.strip().lstrip("@").lower()
    if not HANDLE_RE.match(cleaned) or cleaned in RESERVED_HANDLES:
        return None
    return cleaned


def parse_instagram_handle(raw: Any) -> str:
    if not isinstance(raw, str):
        return ""
    cleaned = re.sub(r"[^a-z0-9._]", "", raw.strip().lstrip("@").lower())[:30]
    if not cleaned or not IG_HANDLE_RE.match(cleaned):
        return ""
    return cleaned


def default_tree_config(handle: str) -> dict[str, Any]:
    return {
        "handle": handle,
        "displayName": f"@{handle}" if handle else "Your Holiday Tree",
        "avatar": "",
        "prompt": OWNER_PROMPT_PRESETS[0],
        "mutedWords": "",
        "instagramHandle": "",
        "themeId": "fairy",
        "topper": "star",
        "shape": "classic",
        "scenery": "aurora",
        "privacyMode": "private",
        "inviteCode": "",
        "spotifyUrl": "",
        "spotifyTitle": "",
        "showSnow": True,
        "showGarland": True,
        "showOrnaments": True,
        "pauseInbox": False,
        "christmasLock": False,
        "supporter": False,
    }


def sanitize_config_patch(patch: Any, base: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(patch, dict):
        return dict(base)
    out = dict(base)
    if isinstance(patch.get("displayName"), str) and patch["displayName"].strip():
        out["displayName"] = patch["displayName"].strip()[:40]
    if isinstance(patch.get("avatar"), str):
        out["avatar"] = patch["avatar"][:4]
    if isinstance(patch.get("prompt"), str) and patch["prompt"].strip():
        out["prompt"] = patch["prompt"].strip()[:140]
    if isinstance(patch.get("mutedWords"), str):
        out["mutedWords"] = patch["mutedWords"][:240]
    if "instagramHandle" in patch:
        out["instagramHandle"] = parse_instagram_handle(patch.get("instagramHandle"))
    if isinstance(patch.get("themeId"), str) and patch["themeId"] in TREE_THEMES:
        out["themeId"] = patch["themeId"]
    if isinstance(patch.get("topper"), str) and patch["topper"] in TREE_TOPPERS:
        out["topper"] = patch["topper"]
    if isinstance(patch.get("shape"), str) and patch["shape"] in TREE_SHAPES:
        out["shape"] = patch["shape"]
    if isinstance(patch.get("scenery"), str):
        sc = patch["scenery"]
        if sc in TREE_SCENERIES:
            out["scenery"] = sc
        elif sc in ("night", "frost"):
            out["scenery"] = "aurora"
    if isinstance(patch.get("privacyMode"), str) and patch["privacyMode"] in PRIVACY_MODES:
        out["privacyMode"] = patch["privacyMode"]
    if "inviteCode" in patch and isinstance(patch.get("inviteCode"), str):
        out["inviteCode"] = re.sub(r"[^A-Z0-9]", "", patch["inviteCode"].strip().upper())[:12]
    if "spotifyUrl" in patch:
        raw_sp = str(patch.get("spotifyUrl") or "").strip()
        if not raw_sp:
            out["spotifyUrl"] = ""
            out["spotifyTitle"] = ""
        else:
            parsed_sp = parse_spotify_url(raw_sp)
            if parsed_sp:
                out["spotifyUrl"] = parsed_sp["canonicalUrl"]
    if isinstance(patch.get("spotifyTitle"), str):
        out["spotifyTitle"] = patch["spotifyTitle"].strip()[:100]
    for bool_key in ("showSnow", "showGarland", "showOrnaments", "pauseInbox", "christmasLock"):
        if isinstance(patch.get(bool_key), bool):
            out[bool_key] = patch[bool_key]
    out["supporter"] = bool(base.get("supporter", False))
    return out


def get_site_origin() -> str:
    raw = os.environ.get("NEXT_PUBLIC_SITE_URL", "").strip()
    if raw:
        return raw.rstrip("/")
    vercel_url = os.environ.get("VERCEL_PROJECT_PRODUCTION_URL", "").strip()
    if vercel_url:
        return f"https://{vercel_url}".rstrip("/")
    return "https://hoho-xo.vercel.app"


GA_ID_RE = re.compile(r"^G-[A-Z0-9]{6,16}$")


def get_ga_measurement_id() -> str:
    raw = os.environ.get("NEXT_PUBLIC_GA_MEASUREMENT_ID", "").strip().upper()
    return raw if GA_ID_RE.match(raw) else ""


def get_kofi_url() -> str:
    raw = os.environ.get("NEXT_PUBLIC_KOFI_URL", "").strip()
    return raw if raw.startswith("https://") and "ko-fi.com/" in raw.lower() else ""


def get_support_links() -> list[dict[str, str]]:
    specs = [
        ("NEXT_PUBLIC_KOFI_URL", "Ko-fi", "Buy a warm cocoa"),
        ("NEXT_PUBLIC_BUYMEACOFFEE_URL", "Buy Me a Coffee", "Optional tip"),
        ("NEXT_PUBLIC_PAYPAL_URL", "PayPal", "Direct tip"),
        ("NEXT_PUBLIC_PATREON_URL", "Patreon", "Monthly support"),
        ("NEXT_PUBLIC_GITHUB_SPONSORS_URL", "GitHub Sponsors", "Sponsor open source"),
        (
            "NEXT_PUBLIC_CUSTOM_SUPPORT_URL",
            os.environ.get("NEXT_PUBLIC_CUSTOM_SUPPORT_LABEL", "Support Tip").strip()
            or "Support Tip",
            os.environ.get("NEXT_PUBLIC_CUSTOM_SUPPORT_DESC", "Optional tip").strip()
            or "Optional tip",
        ),
    ]
    out: list[dict[str, str]] = []
    for env_key, label, desc in specs:
        url = os.environ.get(env_key, "").strip()
        if url.startswith("https://"):
            out.append({"label": label, "description": desc, "url": url})
    return out
