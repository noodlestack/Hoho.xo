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
        font_lg = ImageFont.truetype("public/fonts/fredoka-var.woff2", 60)
        font_md = ImageFont.truetype("public/fonts/nunito-var.woff2", 28)
        font_sm = ImageFont.truetype("public/fonts/jetbrains-mono-600.woff2", 21)
    except Exception:
        font_lg = ImageFont.load_default()
        font_md = ImageFont.load_default()
        font_sm = ImageFont.load_default()

    accent = theme["swatch"]
    foliage = theme["foliage"][3]
    qr_mod = theme.get("qrModule", "#0E3C2D")
    qr_find = theme.get("qrFinderDark", "#1E6049")

    badge_text = f"HOHO.XO  ·  HAPPY HOLIDAYS  ·  {theme['label'].upper()} TREE"
    draw.text((76, 86), badge_text, fill=accent, font=font_sm)

    heading = f"@{handle}" if handle else "Happy Holidays!"
    draw.text((76, 165), heading, fill="#F6F2E9", font=font_lg)

    sub = (
        prompt
        or "Share one QR or bio link. Friends hang ornaments and you unfold secret letters on Christmas."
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
        draw.text((76, 266 + idx * 42), line, fill="#B2B7C4", font=font_md)

    count_label = (
        f"{ornament_count} {'ornament' if ornament_count == 1 else 'ornaments'} hung on this tree"
        if handle
        else "8 winter worlds · Anonymous holiday letters · Zero sign-in"
    )
    draw.text((76, 458), count_label, fill=foliage, font=font_sm)
    draw.text(
        (76, 514),
        "Scan QR or tap link to hang a holiday ornament · hoho-xo.vercel.app",
        fill="#8E96A8",
        font=font_sm,
    )

    ascii_rows = [
        "     *     ",
        "    /+\\    ",
        "   * . +   ",
        "  /+ @ .\\  ",
        " / o + * \\ ",
        "+ * @ . + *",
        "    |||    ",
    ]
    for idx, row in enumerate(ascii_rows):
        color = theme["star"] if idx == 0 else theme["trunk"] if idx == 6 else foliage
        draw.text((876, 86 + idx * 32), row, fill=color, font=font_sm)

    # Embedded scannable mini QR plate inside right panel for direct social sharing
    target_url = f"https://hoho-xo.vercel.app/t/{handle}" if handle else "https://hoho-xo.vercel.app"
    qr_data = generate_qr_matrix(target_url, high_contrast=False)
    n = int(qr_data["size"])
    grid = qr_data["grid"]
    qr_box = 200
    qr_x0 = 860
    qr_y0 = 336
    draw.rounded_rectangle(
        [qr_x0 - 14, qr_y0 - 14, qr_x0 + qr_box + 14, qr_y0 + qr_box + 14],
        radius=16,
        fill="#FAF5EB",
        outline=accent,
        width=3,
    )
    cell = qr_box / max(1, n)
    for r in range(n):
        for c in range(n):
            if grid[r * n + c]:
                is_finder = (r < 7 and c < 7) or (r < 7 and c >= n - 7) or (r >= n - 7 and c < 7)
                x1 = int(qr_x0 + c * cell)
                y1 = int(qr_y0 + r * cell)
                draw.rectangle(
                    [x1, y1, int(x1 + cell + 0.8), int(y1 + cell + 0.8)],
                    fill=qr_find if is_finder else qr_mod,
                )

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()
