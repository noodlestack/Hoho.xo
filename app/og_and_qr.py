from __future__ import annotations

import hashlib
import hmac
import io
from typing import Any

import qrcode
from PIL import Image, ImageDraw, ImageFont

from app.config import TREE_THEMES

MAX_QR_BYTES = 512


def sign_share_token(handle: str, secret: str) -> str:
    """Create a compact HMAC checksum token for share URL verification."""
    return hmac.new(secret.encode("utf-8"), handle.encode("utf-8"), hashlib.sha256).hexdigest()[:16]


def verify_share_token(handle: str, token: str, secret: str) -> bool:
    expected = sign_share_token(handle, secret)
    return hmac.compare_digest(expected, str(token or ""))


def generate_qr_matrix(
    value: str,
    *,
    high_contrast: bool = False,
    strict: bool = False,
) -> dict[str, Any]:
    """Generates a deterministic ECC-M (or ECC-H high-contrast) QR matrix with payload bounds."""
    encoded = value.encode("utf-8")
    if strict and len(encoded) > MAX_QR_BYTES:
        raise ValueError(f"QR payload exceeds {MAX_QR_BYTES} bytes ({len(encoded)} bytes).")

    ec_level = (
        qrcode.constants.ERROR_CORRECT_H if high_contrast else qrcode.constants.ERROR_CORRECT_M
    )
    border = 4 if high_contrast else 0
    qr = qrcode.QRCode(
        version=None,
        error_correction=ec_level,
        box_size=1,
        border=border,
    )
    qr.add_data(value[:MAX_QR_BYTES])
    qr.make(fit=True)
    mat = qr.get_matrix()
    size = len(mat)
    grid = [1 if cell else 0 for row in mat for cell in row]
    return {
        "ok": True,
        "size": size,
        "grid": grid,
        "border": border,
        "ec": "H" if high_contrast else "M",
        "colors": {"fg": "#000000", "bg": "#FFFFFF"} if high_contrast else None,
    }


def render_og_image_png(
    handle: str | None = None,
    prompt: str | None = None,
    theme_id: str = "fairy",
    ornament_count: int = 0,
) -> bytes:
    """Renders a crisp 1200x630 dark editorial OpenGraph PNG card using Pillow."""
    theme = TREE_THEMES.get(theme_id, TREE_THEMES["fairy"])
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), "#06080D")
    draw = ImageDraw.Draw(img)

    # Subtle outer frame & right ASCII card panel
    draw.rounded_rectangle([32, 32, w - 32, h - 32], radius=28, outline="#262B38", width=2)
    draw.rounded_rectangle(
        [780, 64, w - 64, h - 64], radius=24, fill="#0D111A", outline="#283042", width=2
    )

    try:
        font_lg = ImageFont.truetype("public/fonts/instrument-serif-400.woff2", 62)
        font_md = ImageFont.truetype("public/fonts/figtree-600.woff2", 28)
        font_sm = ImageFont.truetype("public/fonts/jetbrains-mono-600.woff2", 22)
    except Exception:
        font_lg = ImageFont.load_default()
        font_md = ImageFont.load_default()
        font_sm = ImageFont.load_default()

    accent = theme["swatch"]
    foliage = theme["foliage"][3]

    badge_text = f"HOHO.XO  ·  {theme['label'].upper()} TREE"
    draw.text((76, 86), badge_text, fill=accent, font=font_sm)

    heading = f"@{handle}" if handle else "Hoho.xo"
    draw.text((76, 165), heading, fill="#F6F2E9", font=font_lg)

    sub = (
        prompt
        or "Share a 3D ASCII Christmas tree link. Friends send anonymous notes that hang as ornaments."
    )[:110]
    lines: list[str] = []
    cur = ""
    for word in sub.split():
        nxt = f"{cur} {word}".strip()
        if len(nxt) <= 38:
            cur = nxt
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)

    for idx, line in enumerate(lines[:3]):
        draw.text((76, 270 + idx * 42), line, fill="#B2B7C4", font=font_md)

    count_label = (
        f"{ornament_count} {'ornament' if ornament_count == 1 else 'ornaments'} hung"
        if handle
        else "100% anonymous · Zero visitor sign-in"
    )
    draw.text((76, 470), count_label, fill=foliage, font=font_sm)
    draw.text(
        (76, 520),
        "Scan or tap to hang an anonymous holiday letter · made by noodlestack",
        fill="#8E96A8",
        font=font_sm,
    )

    ascii_rows = [
        "      *      ",
        "     /+\\     ",
        "    * . +    ",
        "   /+ @ .\\   ",
        "  . + * o +  ",
        " / o . + * \\ ",
        "+ * @ . + o *",
        "     |||     ",
    ]
    for idx, row in enumerate(ascii_rows):
        color = theme["star"] if idx == 0 else theme["trunk"] if idx == 7 else foliage
        draw.text((855, 130 + idx * 46), row, fill=color, font=font_sm)

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()
