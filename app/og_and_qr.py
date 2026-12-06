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


def _draw_pixel_tree_og(
    img: Image.Image,
    cx: int,
    top_y: int,
    scale: int,
    theme: dict[str, Any],
) -> None:
    """Draw a crisp 16-bit pixel-art evergreen tree with snow caps, lights, and gifts onto an OG image."""
    w, h = 44, 54
    sprite = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = sprite.load()
    foliage = theme.get("foliage") or ["#163F34", "#245F4C", "#36886B", "#7BE7B8"]
    dark, mid, bright, hi = foliage[0], foliage[1], foliage[2], foliage[3]
    star_col = theme.get("star") or "#FFE082"
    garland_col = theme.get("garland") or "#E8BE5A"
    outline = "#091410"

    def hex_rgba(c: str) -> tuple[int, int, int, int]:
        c = c.lstrip("#")
        return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)

    def put(x: int, y: int, c: str) -> None:
        if 0 <= x < w and 0 <= y < h:
            px[x, y] = hex_rgba(c)

    scx = w // 2
    # Trunk
    for y in range(44, 51):
        for dx in range(-2, 3):
            put(scx + dx, y, "#6B4226" if dx <= 0 else "#3E2414")
    # 4 scalloped pine tiers
    tiers = [(34, 45, 16), (25, 36, 13), (17, 27, 10), (9, 19, 6)]
    for y0, y1, hw in tiers:
        for y in range(y0, y1 + 1):
            frac = (y - y0) / max(1, y1 - y0)
            rw = max(1, int((0.15 + 0.85 * frac) * hw))
            for dx in range(-rw, rw + 1):
                if abs(dx) == rw:
                    put(scx + dx, y, outline)
                elif y == y1 and (dx % 3 == 0):
                    put(scx + dx, y, "#E6F2FA")
                elif dx < -rw // 3:
                    put(scx + dx, y, hi if (dx + y) % 2 == 0 else bright)
                elif dx < rw // 3:
                    put(scx + dx, y, bright if (dx + y) % 2 == 0 else mid)
                else:
                    put(scx + dx, y, mid if (dx + y) % 2 == 0 else dark)
    # Golden garland dots & twinkling lights
    for gy, span in [(17, 4), (25, 7), (34, 10), (42, 13)]:
        for dx in range(-span, span + 1, 3):
            put(scx + dx, gy, garland_col if dx % 2 == 0 else "#FFF4C2")
    # Star topper
    for dx in range(-2, 3):
        put(scx + dx, 6, star_col)
    for dy in range(-2, 3):
        put(scx, 6 + dy, star_col)
    put(scx, 6, "#FFFDF0")
    # Two pixel gifts at base
    for gx, col, rib in [(scx - 9, "#C53B41", "#F5C451"), (scx + 4, "#2A6D50", "#FAF5EB")]:
        for y in range(46, 51):
            for x in range(gx, gx + 5):
                put(x, y, rib if (x == gx + 2 or y == 48) else col)

    resized = sprite.resize((w * scale, h * scale), Image.Resampling.NEAREST)
    img.paste(resized, (cx - (w * scale) // 2, top_y), resized)


def render_og_image_png(
    handle: str | None = None,
    prompt: str | None = None,
    theme_id: str = "fairy",
    ornament_count: int = 0,
) -> bytes:
    """Renders a crisp 1200x630 pixel-art OpenGraph PNG card with zero text/QR overlap."""
    theme = TREE_THEMES.get(theme_id, TREE_THEMES["fairy"])
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), "#070910")
    draw = ImageDraw.Draw(img)

    # Subtle twinkling pixel stars in background
    for sx, sy, sr in [
        (110, 68, 2), (260, 118, 1), (420, 74, 2), (610, 96, 1), (700, 64, 2),
        (140, 420, 1), (540, 490, 2), (680, 390, 1), (820, 82, 2), (1090, 92, 2),
    ]:
        draw.rectangle([sx, sy, sx + sr, sy + sr], fill="#DCE6F5")

    # Outer frame & right-hand showcase card
    draw.rounded_rectangle([28, 28, w - 28, h - 28], radius=28, outline="#262E40", width=2)
    draw.rounded_rectangle(
        [756, 56, w - 56, h - 56], radius=24, fill="#0D121D", outline="#283347", width=2
    )

    try:
        font_lg = ImageFont.truetype("public/fonts/fredoka-var.woff2", 62)
        font_md = ImageFont.truetype("public/fonts/nunito-var.woff2", 28)
        font_sm = ImageFont.truetype("public/fonts/jetbrains-mono-600.woff2", 19)
    except Exception:
        font_lg = ImageFont.load_default()
        font_md = ImageFont.load_default()
        font_sm = ImageFont.load_default()

    accent = theme["swatch"]
    foliage = theme["foliage"][3]
    qr_mod = theme.get("qrModule", "#0E3C2D")
    qr_find = theme.get("qrFinderDark", "#1E6049")

    badge_text = f"HOHO.XO  ·  {theme['label'].upper()} PIXEL TREE"
    draw.text((72, 82), badge_text, fill=accent, font=font_sm)

    heading = f"@{handle}" if handle else "Happy Holidays!"
    draw.text((72, 152), heading, fill="#FAF5EB", font=font_lg)

    sub = (
        prompt
        or "Share one QR or bio link. Friends hang ornaments and you unfold secret letters on Christmas."
    )[:104]
    lines: list[str] = []
    cur = ""
    for word in sub.split():
        nxt = f"{cur} {word}".strip()
        if len(nxt) <= 34:
            cur = nxt
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)

    for idx, line in enumerate(lines[:3]):
        draw.text((72, 250 + idx * 42), line, fill="#B8C0D0", font=font_md)

    count_label = (
        f"{ornament_count} {'ornament' if ornament_count == 1 else 'ornaments'} hung on this tree"
        if handle
        else "8 winter worlds · Pixel cat Mochi · Secret letters"
    )
    draw.text((72, 444), count_label, fill=foliage, font=font_sm)
    draw.text(
        (72, 498),
        "Scan QR or visit hoho-xo.vercel.app",
        fill="#8E98AC",
        font=font_sm,
    )

    # Crisp 16-bit pixel-art holiday tree in top of right panel
    _draw_pixel_tree_og(img, 950, 74, 4, theme)

    # Embedded theme-matched scannable QR plate cleanly below the pixel tree
    target_url = f"https://hoho-xo.vercel.app/t/{handle}" if handle else "https://hoho-xo.vercel.app"
    qr_data = generate_qr_matrix(target_url, high_contrast=False)
    n = int(qr_data["size"])
    grid = qr_data["grid"]
    qr_box = 204
    qr_x0 = 950 - qr_box // 2
    qr_y0 = 326
    draw.rounded_rectangle(
        [qr_x0 - 14, qr_y0 - 14, qr_x0 + qr_box + 14, qr_y0 + qr_box + 14],
        radius=18,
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
