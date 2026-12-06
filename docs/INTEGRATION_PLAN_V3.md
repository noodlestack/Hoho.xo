# Hoho.xo v3 — Six-Reference Integration & Craft Plan

## 1. License Gate & Audit

| Reference | URL | License | Verdict | What We Integrate |
| :--- | :--- | :--- | :--- | :--- |
| **Elevate North Christmas Tree** | `https://elevatenorth.studio/christmas-tree/` | Proprietary showcase | **Ideas-only** | World grounding (full moon, aurora curtains, pine-ridge silhouette, snowy foreground hill), one-click **Explode** 3D burst/reassemble toy, physical brass-eyelet + gold-string gift-tag stationery, compact 4-icon mobile bar. |
| **SaadRimeh / NEW-YEAR-TREE** | `https://github.com/SaadRimeh/NEW-YEAR-TREE` & `https://newyeartree2027.vercel.app/` | **Unlicensed** | **Ideas-only** | Top-to-bottom tree growth bloom animation on load/theme change, quiet monospace `tabular-nums` live telemetry (`FPS · GLYPHS · LIGHTS`), rocket-trail fireworks rising from the snow ridge, adaptive performance scaling on coarse/low-core devices. |
| **heydamir / unslop** | `https://github.com/heydamir/unslop` | **CC-BY-4.0** | **Adopt principles (with attribution)** | 5-line Direction brief + 9 Redline Passes: strict `4px` spacing grid, single *Ink* neutral ramp with `8%` hairlines, zero emoji in UI chrome (replaced with `16px` stroke SVG icons), sentence-case labels (no `ALL CAPS` shouty labels, no `!` hype copy), `400/500/600` type weights, `tabular-nums`, nested border radii, quiet chrome letting the 3D tree be the unmistakable *Moment*. |
| **patch-gg / pixelfx** | `https://github.com/patch-gg/pixelfx` | **MIT** (`font.js` excluded) | **Port math (with attribution)** | 4×4 Bayer ordered dithering (`[0,8,2,10,...]`), CRT warm-up flash + rolling refresh band + odd-row scanlines + 30Hz flicker, RGB-split glitch burst on `Explode` / `CRT` transitions. Zero `font.js` copied. |
| **caru-ini / stack-diagram** | `https://github.com/caru-ini/stack-diagram` | **MIT** | **Adapt geometry/CSS (with attribution)** | Interactive `/architecture` ("How Hoho.xo Works") page in pure Jinja2 + CSS + SVG: `24px × 24px` graph-paper canvas, OKLCH tokens, `132×100` collision-free nodes, synchronized `<svg>` edges with `context-stroke` arrowheads, and click-to-inspect node details. |

---

## 2. Unslop 5-Line Direction Brief for Hoho.xo
- **Product**: Hoho.xo — an interactive 3D ASCII holiday tree where friends hang anonymous ornaments and owners unfold secret letters on Christmas.
- **Character**: Nocturnal, tactile, letterpress.
- **World**: Arctic pine-ridge winter night and archival cotton stationery (deep *Ink* neutral surfaces `#07080d / #0b0d14 / #11141c / #1a1e28`, `8%` hairlines, single warm brass accent `#e8be5a`).
- **Moments**: (1) The full-bleed 3D winter world & glowing ASCII conifer with genuine MIT SVG ornaments, (2) the physical wax-sealed envelope & brass-eyelet gift-tag stationery card.
- **Signature**: Every ornament links visually to its letter via a physical brass eyelet + color-coded ribbon accent, and the tree seamlessly morphs into a scannable QR code.

---

## 3. Concrete Implementation Changes
1. **`public/js/tree-renderer.js`**:
   - Grounded winter night world: glowing full moon, drifting northern aurora curtains, distant pine-ridge silhouette, and curved snow-drift foreground hill.
   - Top-to-bottom tree growth bloom (`growProgress` `0 → 1` on initial load and theme switches).
   - One-click **Explode** 3D burst-and-reassemble physics (`triggerExplode()`), plus **rocket-trail fireworks** rising from the snow ridge.
   - **PixelFX Post-FX Modes**: `ASCII`, `Bayer` (4×4 Bayer ordered dithering matrix), `CRT` (PixelFX warm-up flash + rolling refresh band + odd-row scanlines + 30Hz flicker + subtle RGB glitch), `Nebula`, and `Dim`.
   - Adaptive performance scaling (`hardwareConcurrency <= 4` or coarse pointer) + live telemetry callback (`fps`, `glyphs`, `lights`, `backend`).
2. **`templates/experience.html` & `public/css/hoho.css` & `public/js/app.js`**:
   - Full Unslop 9-pass audit: `4px` spacing scale, *Ink* neutral ramp, `8%` hairlines, sentence-case UI labels, crisp `16px` inline SVG line icons (zero emoji in chrome!), quiet monospace `tabular-nums` live telemetry pill, physical brass-eyelet + gold-string header on the stationery letter card, and compact non-scrolling mobile icon dock.
3. **`app/routes_pages.py` & `templates/architecture.html`**:
   - New `/architecture` route rendering an interactive `stack-diagram`-inspired visual system map of Hoho.xo (Browser WebGL2 + PixelFX → FastAPI Routes → Security/Privacy Boundary → Upstash Redis → SSE Live Drops → Dynamic OG/QR) with click-to-inspect node details.
4. **Tests & Verification**:
   - Update `THIRD_PARTY.md` with exact MIT & CC-BY-4.0 attributions.
   - Add `/architecture` test in `tests/test_hoho.py`, run `uv run ruff check app tests` + `uv run pytest -v`, commit & push to `main`, and verify live on `https://hoho-xo.vercel.app/` and `https://hoho-xo.vercel.app/architecture`.
