"""Generate Hoho.xo brand SVGs and social/promo PNG assets deterministically."""
from __future__ import annotations

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.og_and_qr import generate_qr_matrix, render_og_image_png  # noqa: E402

ASSETS = ROOT / "assets"
LIVE_URL = "https://hoho-xo.vercel.app/"

NIGHT = (7, 8, 13)
PAPER = (250, 245, 235)
GOLD = (232, 190, 90)
EVERGREEN = (42, 109, 80)
LEAF_HI = (116, 227, 154)
BERRY = (197, 59, 65)
TEXT = (246, 242, 233)
MUTED = (178, 183, 196)


def _font(size: int, mono: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/consolab.ttf" if mono else "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/consola.ttf" if mono else "C:/Windows/Fonts/georgia.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
        if mono
        else "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def write_brand_svgs() -> None:
    brand_dir = ASSETS / "brand"
    brand_dir.mkdir(parents=True, exist_ok=True)

    (brand_dir / "favicon.svg").write_text(
        """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">
  <rect width="32" height="32" rx="7" fill="#07080D"/>
  <rect x="15" y="4" width="2" height="24" fill="#E8BE5A"/>
  <rect x="4" y="15" width="24" height="2" fill="#E8BE5A"/>
  <rect x="9" y="9" width="3" height="3" fill="#E8BE5A"/>
  <rect x="20" y="9" width="3" height="3" fill="#E8BE5A"/>
  <rect x="9" y="20" width="3" height="3" fill="#E8BE5A"/>
  <rect x="20" y="20" width="3" height="3" fill="#E8BE5A"/>
  <rect x="12" y="12" width="8" height="8" fill="#E8BE5A"/>
  <rect x="14" y="14" width="4" height="4" fill="#FFF4D0"/>
</svg>
""",
        encoding="utf-8",
    )

    (brand_dir / "logo-mark.svg").write_text(
        """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect width="128" height="128" rx="28" fill="#07080D"/>
  <rect x="4" y="4" width="120" height="120" rx="24" stroke="#E8BE5A" stroke-opacity="0.35" stroke-width="2"/>
  <path d="M64 16L67 25L76 28L67 31L64 40L61 31L52 28L61 25Z" fill="#E8BE5A"/>
  <path d="M64 38L84 64H44L64 38Z" fill="#2A6D50"/>
  <path d="M64 54L92 84H36L64 54Z" fill="#3B916A"/>
  <path d="M64 72L98 102H30L64 72Z" fill="#2A6D50"/>
  <rect x="57" y="102" width="14" height="12" rx="2" fill="#8C5F43"/>
  <circle cx="56" cy="64" r="3.5" fill="#E8BE5A"/>
  <circle cx="74" cy="74" r="3.5" fill="#C53B41"/>
  <circle cx="51" cy="89" r="3.5" fill="#FAF5EB"/>
  <circle cx="77" cy="92" r="3.5" fill="#E8BE5A"/>
</svg>
""",
        encoding="utf-8",
    )

    (brand_dir / "logo.svg").write_text(
        """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 116" fill="none">
  <rect width="460" height="116" rx="26" fill="#0A0E18"/>
  <rect x="2.5" y="2.5" width="455" height="111" rx="23.5" stroke="#E8BE5A" stroke-opacity="0.34" stroke-width="2"/>
  <!-- Crisp 16-bit Pixel Holiday Tree Emblem -->
  <g transform="translate(28,16)" shape-rendering="crispEdges">
    <!-- Star -->
    <rect x="26" y="0" width="4" height="12" fill="#FFE082"/>
    <rect x="22" y="4" width="12" height="4" fill="#FFE082"/>
    <rect x="26" y="4" width="4" height="4" fill="#FFFDF0"/>
    <!-- Tier 1 -->
    <rect x="22" y="14" width="12" height="6" fill="#378F65"/>
    <rect x="18" y="20" width="20" height="6" fill="#216144"/>
    <rect x="18" y="20" width="8" height="6" fill="#378F65"/>
    <!-- Tier 2 -->
    <rect x="14" y="26" width="28" height="8" fill="#216144"/>
    <rect x="14" y="26" width="12" height="8" fill="#378F65"/>
    <rect x="10" y="34" width="36" height="8" fill="#143D2B"/>
    <rect x="10" y="34" width="16" height="8" fill="#216144"/>
    <!-- Tier 3 -->
    <rect x="6" y="42" width="44" height="10" fill="#216144"/>
    <rect x="6" y="42" width="18" height="10" fill="#378F65"/>
    <rect x="2" y="52" width="52" height="10" fill="#143D2B"/>
    <rect x="2" y="52" width="20" height="10" fill="#216144"/>
    <!-- Snow & Lights -->
    <rect x="10" y="38" width="6" height="4" fill="#E6F2FA"/>
    <rect x="40" y="38" width="6" height="4" fill="#E6F2FA"/>
    <rect x="4" y="58" width="8" height="4" fill="#E6F2FA"/>
    <rect x="44" y="58" width="8" height="4" fill="#E6F2FA"/>
    <rect x="22" y="28" width="4" height="4" fill="#F5C451"/>
    <rect x="34" y="46" width="4" height="4" fill="#C53B41"/>
    <rect x="16" y="48" width="4" height="4" fill="#FAF5EB"/>
    <!-- Trunk & Gifts -->
    <rect x="22" y="62" width="12" height="12" fill="#6B4226"/>
    <rect x="28" y="62" width="6" height="12" fill="#3E2414"/>
    <rect x="8" y="66" width="10" height="8" fill="#C53B41"/>
    <rect x="12" y="66" width="2" height="8" fill="#F5C451"/>
    <rect x="38" y="66" width="10" height="8" fill="#2A6D50"/>
    <rect x="42" y="66" width="2" height="8" fill="#FAF5EB"/>
  </g>
  <!-- Rounded Cutesy Wordmark (zero serif, zero right-edge clipping) -->
  <text x="114" y="61" fill="#FAF5EB" font-family="ui-rounded, 'Fredoka', 'Nunito', 'Trebuchet MS', system-ui, sans-serif" font-size="44" font-weight="700" letter-spacing="-0.5">Hoho.xo</text>
  <text x="116" y="88" fill="#A8B4C8" font-family="ui-rounded, 'Nunito', system-ui, sans-serif" font-size="14" font-weight="600" letter-spacing="0.4">Pixel Holiday Tree · Secret Letters · Mochi</text>
</svg>
""",
        encoding="utf-8",
    )


def _draw_qr_plate(draw: ImageDraw.ImageDraw, url: str, cx: int, top_y: int, box_size: int) -> None:
    qr = generate_qr_matrix(url)
    n = qr["size"]
    grid = qr["grid"]
    quiet = 4
    x0 = cx - box_size // 2
    draw.rounded_rectangle([x0, top_y, x0 + box_size, top_y + box_size], radius=24, fill=PAPER, outline=GOLD, width=4)
    cell = box_size / (n + quiet * 2)
    for r in range(n):
        for c in range(n):
            if grid[r * n + c]:
                is_finder = (r < 7 and c < 7) or (r < 7 and c >= n - 7) or (r >= n - 7 and c < 7)
                px0 = int(x0 + (c + quiet) * cell)
                py0 = int(top_y + (r + quiet) * cell)
                px1 = int(math.ceil(x0 + (c + quiet + 1) * cell))
                py1 = int(math.ceil(top_y + (r + quiet + 1) * cell))
                draw.rectangle([px0, py0, px1, py1], fill=(30, 96, 73) if is_finder else (14, 60, 45))


def _draw_ascii_tree(draw: ImageDraw.ImageDraw, cx: int, top_y: int, height: int, font_size: int) -> None:
    glyphs = ["@", "#", "%", "*", "+", ":", "."]
    mono = _font(font_size, mono=True)
    rows = 22
    step_y = height / rows
    draw.text((cx, top_y - step_y * 1.1), "✦", fill=GOLD, font=_font(int(font_size * 1.8), mono=True), anchor="mm")
    for r in range(rows):
        t = (r + 0.5) / rows
        tier = (t * 4.0) % 1.0
        half_w = int((0.12 + 0.88 * t) * (0.76 + 0.28 * tier) * (height * 0.34))
        cols = max(3, int((half_w * 2) / (font_size * 0.72)))
        y = top_y + r * step_y
        for i in range(cols):
            u = (i / max(1, cols - 1)) * 2 - 1
            x = cx + u * half_w
            h = (r * 37 + i * 19) % 29
            if h == 0:
                ch, col = "●", BERRY
            elif h == 3:
                ch, col = "✦", GOLD
            elif h == 7:
                ch, col = "○", PAPER
            else:
                ch = glyphs[(r + i) % len(glyphs)]
                col = LEAF_HI if abs(u) < 0.45 else EVERGREEN
            draw.text((x, y), ch, fill=col, font=mono, anchor="mm")
    trunk_w = int(height * 0.08)
    trunk_h = int(height * 0.1)
    draw.rounded_rectangle(
        [cx - trunk_w // 2, top_y + height, cx + trunk_w // 2, top_y + height + trunk_h],
        radius=6,
        fill=(124, 88, 66),
    )


def _render_card(path: Path, width: int, height: int, subtitle: str) -> None:
    img = Image.new("RGB", (width, height), NIGHT)
    draw = ImageDraw.Draw(img)
    pad = int(min(width, height) * 0.045)
    draw.rounded_rectangle([pad, pad, width - pad, height - pad], radius=36, outline=(52, 62, 84), width=3)

    scale = width / 1080.0
    draw.text(
        (width // 2, int(pad + 68 * scale)),
        "HOHO.XO · CHRISTMAS 2026",
        fill=GOLD,
        font=_font(int(26 * scale), mono=True),
        anchor="mm",
    )
    draw.text(
        (width // 2, int(pad + 132 * scale)),
        "Happy Holidays!",
        fill=TEXT,
        font=_font(int(52 * scale)),
        anchor="mm",
    )
    draw.text(
        (width // 2, int(pad + 188 * scale)),
        subtitle,
        fill=MUTED,
        font=_font(int(24 * scale), mono=True),
        anchor="mm",
    )

    tree_top = int(height * 0.23)
    tree_h = int(height * 0.36)
    _draw_ascii_tree(draw, width // 2, tree_top, tree_h, max(16, int(24 * scale)))

    qr_size = int(min(width * 0.36, height * 0.24))
    qr_top = int(height - pad - qr_size - 110 * scale)
    _draw_qr_plate(draw, LIVE_URL, width // 2, qr_top, qr_size)

    draw.text(
        (width // 2, int(height - pad - 54 * scale)),
        "hoho-xo.vercel.app · Scan or tap to hang a secret letter",
        fill=TEXT,
        font=_font(int(24 * scale), mono=True),
        anchor="mm",
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, format="PNG", optimize=True)


def main() -> None:
    write_brand_svgs()

    social_dir = ASSETS / "social"
    social_dir.mkdir(parents=True, exist_ok=True)
    og_bytes = render_og_image_png(
        handle="hoho",
        prompt="Share one QR or bio link. Friends hang ornaments and you unfold secret letters on Christmas.",
        theme_id="fairy",
        ornament_count=24,
    )
    (social_dir / "og-preview.png").write_bytes(og_bytes)
    _render_card(social_dir / "share-card.png", 1080, 1350, "Share one QR · Unfold letters on Dec 25")
    _render_card(social_dir / "reel-cover.png", 1080, 1920, "8 Winter Worlds · Spotify · 4K Exports")

    # Standalone example QR plate
    qr_img = Image.new("RGB", (960, 960), NIGHT)
    qr_draw = ImageDraw.Draw(qr_img)
    _draw_qr_plate(qr_draw, LIVE_URL, 480, 90, 700)
    qr_draw.text((480, 865), "hoho-xo.vercel.app · Scan for Hoho.xo", fill=TEXT, font=_font(28, mono=True), anchor="mm")
    qr_img.save(ASSETS / "qr-example.png", format="PNG", optimize=True)

    # 4K vertical promo poster
    _render_card(ASSETS / "promo" / "poster-4k.png", 2160, 3840, "Pixel Holiday Tree · Secret Letters · 4K")

    # Ko-fi / GitHub 512x512 square avatar PNG
    av = Image.new("RGB", (512, 512), NIGHT)
    av_draw = ImageDraw.Draw(av)
    av_draw.rounded_rectangle([16, 16, 496, 496], radius=96, outline=GOLD, width=6)
    _draw_ascii_tree(av_draw, 256, 118, 256, 20)
    av_draw.text((256, 444), "HOHO.XO", fill=GOLD, font=_font(30, mono=True), anchor="mm")
    av.save(ASSETS / "brand" / "avatar-512.png", format="PNG", optimize=True)

    # Ko-fi 1600x400 header cover banner PNG
    cov = Image.new("RGB", (1600, 400), NIGHT)
    cov_draw = ImageDraw.Draw(cov)
    cov_draw.rounded_rectangle([18, 18, 1582, 382], radius=28, outline=(52, 62, 84), width=3)
    _draw_ascii_tree(cov_draw, 250, 74, 240, 16)
    _draw_ascii_tree(cov_draw, 1350, 74, 240, 16)
    cov_draw.text((800, 116), "HOHO.XO · CHRISTMAS 2026", fill=GOLD, font=_font(24, mono=True), anchor="mm")
    cov_draw.text((800, 192), "Happy Holidays!", fill=TEXT, font=_font(56), anchor="mm")
    cov_draw.text(
        (800, 268),
        "Share one QR or bio link · Unfold secret letters on Christmas",
        fill=MUTED,
        font=_font(24, mono=True),
        anchor="mm",
    )
    cov_draw.text((800, 326), "hoho-xo.vercel.app", fill=LEAF_HI, font=_font(22, mono=True), anchor="mm")
    cov.save(ASSETS / "brand" / "kofi-cover.png", format="PNG", optimize=True)
    print("Generated brand and social assets successfully.")


if __name__ == "__main__":
    main()
