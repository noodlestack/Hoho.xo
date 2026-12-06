# Hoho.xo v2 — Unbelievable Software Engineering Upgrade Plan

## 1. Honest Diagnosis: Why v1 Felt Uninviting
- **SaaS Dashboard Trap on Landing (`/`)**: v1 locked 392px of the viewport into a dark signup form ("YOUR DISPLAY NAME / @HANDLE / PASSWORD") before a visitor could feel the magic of the product.
- **Flat Visual Feedback**: The tree rendered as static ASCII characters with minimal atmospheric depth, no interactive demo ornaments on `/`, no shader modes, no fireworks, and geometric canvas blobs instead of real illustrated holiday ornaments.
- **Missing Core Promise**: The tagline promises *"Unfold secret letters on Christmas"*, yet v1 had no server-enforced **Christmas Day Seal (Dec 25 countdown lock)**, no 3D physical wax-sealed envelope unfolding animation, and no real-time ornament drops.

---

## 2. Genuine Open-Source Assets & Technical References (MIT / Apache-2.0 / CC0)
All sourced directly from GitHub via browser inspection (`THIRD_PARTY.md` updated):
1. **16 Illustrated Color SVG Holiday Ornaments** from [`kangchainx/github-christmas-kit`](https://github.com/kangchainx/github-christmas-kit) (**MIT**) → downloaded locally to `public/assets/ornaments/*.svg` (zero third-party runtime requests; strictly `default-src 'self'`).
2. **UI HUD Vector Icons** from [`tabler/tabler-icons`](https://github.com/tabler/tabler-icons) (**MIT**) → crisp 24×24 SVG icons for controls, sound, shaders, and locks.
3. **Shader & Particle Techniques**:
   - GPU-side **Nebula Scatter / Reassemble** physics inspired by [`wangxj26/starlit-christmas-tree`](https://github.com/wangxj26/starlit-christmas-tree) (**Apache-2.0**) & [`Timo8848/gesture-Christmas_tree-3d_with_photo`](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo) (**MIT**).
   - **Multi-Mode WebGL2 ASCII Shader** (Classic Lit ASCII, CRT Phosphor Scanlines, Starlight Nebula, Cozy Dim Lights) inspired by [`egorshest/webgl-ascii-hero`](https://github.com/egorshest/webgl-ascii-hero) (**MIT**) & [`andrico1234/codrops-ascii-ogl`](https://github.com/andrico1234/codrops-ascii-ogl) (**MIT**).
   - **Interactive Star Fireworks & Dim-Lights Mood** inspired by [`dsjsunu-labs/wish-tree`](https://github.com/dsjsunu-labs/wish-tree) (**MIT**).

---

## 3. Architecture & Feature Upgrades

### A. Cinematic Full-Bleed Landing & Interactive Demo (`/`)
- **Full-Bleed `100vw × 100dvh` 3D Stage**: No static right sidebar wall on landing. The glowing 3D ASCII Christmas tree + animated Aurora Borealis sky + depth-of-field snow fills the entire canvas.
- **Interactive Demo Tree**: 4 pre-hung demo ornaments using the downloaded MIT SVGs. Visitors can immediately hover, click an ornament, and watch a **3D CSS wax-sealed envelope unfold** with a celesta chime — experiencing the full product in 3 seconds before ever creating a tree.
- **Floating Editorial Hero & Dock**: Compact top bar (`Hoho.xo`, `Tree / Top / QR`, shader/mood pills, audio/fireplace controls, `Log In`), bottom floating hero statement + single magnetic gold CTA **"Plant Your Tree →"** that opens a clean, focused creation modal (with Google Sign-In recovery option).
- **Studio & Visitor Pages**: Clean floating drawer/panel toggleable on desktop & mobile so the 3D tree always stays the star of the screen.

### B. Next-Gen WebGL2 Renderer (`public/js/tree-renderer.js`)
- **4 Real-Time Visual Modes**:
  1. `ASCII` — Lit directional 3D ASCII conifer with golden spiral ribbon garland & aurora sky.
  2. `Phosphor` — Retro CRT phosphor glow, subtle scanlines, chromatic edge highlight, and cursor spotlight.
  3. `Nebula` — Particle-physics **Scatter / Assemble** mode: glyphs burst outward into a swirling 3D winter galaxy and reform smoothly.
  4. `Dim` — Cozy dark-room lighting where foliage dims to deep emerald silhouettes so ornaments, fairy lights, and the golden star topper radiate warm bloom.
- **Real SVG Ornament Sprites on the 3D Tree**: Loads the 16 MIT SVG files from `public/assets/ornaments/` as crisp high-DPI textures rendered onto the 3D tree with hover sway, warm radial glow halo, and click hit-testing.
- **Interactive Star Topper Fireworks**: Clicking the golden star (or receiving a live ornament) launches a 3D ASCII/sparkle firework burst.
- **Audio-Reactive Fairy Lights**: Real-time music envelope pulses the fairy lights organically.

### C. Tactile 3D Wax-Sealed Envelope & Christmas Day Lock
- **3D CSS Envelope Unfold**: Clicking any ornament opens a physical crimson/ivory wax-sealed envelope; clicking the wax seal breaks it (`open.wav` chime + sparkle) and slides out the textured cream holiday stationery card with optional handwriting toggle (`Caveat`).
- **Server-Enforced Christmas Day Seal (`unlockOnChristmas`)**: Optional owner setting stored in Redis/JSON. When enabled and `now < Dec 25 00:00 UTC` (or owner's local Dec 25), `GET /api/trees/{handle}/mail` strictly redacts `body` on the server and returns `sealedUntil` + live countdown; owners can toggle instant-read on/off in Settings anytime.

### D. Real-Time Live Ornament Drops (FastAPI SSE)
- `GET /api/trees/{handle}/stream` (`StreamingResponse`, `text/event-stream`) broadcasts live ornament count & newest public ornament stub when a friend hangs a note, triggering a live sky-drop animation + firework burst on the owner's/visitor's 3D tree without page reload.

### E. Rich Convolution-Reverb Audio & Fireplace Soundscape (`public/js/audio-engine.js`)
- Synthesized stereo **Concert Hall Impulse Response (`ConvolverNode`)** for lush, warm celesta/music-box holiday carols (not dry beeps).
- Toggleable **Warm Fireplace Crackle** procedural pink-noise + ember-pop ambient layer.

### F. Visitor "Vibe Chips" & High-Craft 4K Story / Postcard Exports
- 1-tap **Vibe Chips** (*Sweet Wish*, *Core Memory*, *2026 Manifest*, *Playful Roast*, *Secret Note*) on `/t/{handle}` to beat writer's block.
- Upgraded `public/js/share-export.js` rendering the genuine MIT SVG ornaments onto 4K 9:16 Story cards, 6.6s Tree→QR looping videos, and Phone Wallpapers.

---

## 4. Verification & Deployment
- Update `THIRD_PARTY.md` with exact MIT attributions for downloaded SVGs and shader inspirations.
- Expand `tests/test_hoho.py` to test Christmas Day server-side seal enforcement, SSE endpoint headers/payloads, and all 16 downloaded SVG assets.
- Run `uv run ruff check app tests`, `uv run pytest -v`, and local browser visual QA at `1440×900` and `390×844`.
- Commit, push to `main` on GitHub, and verify live production on `https://hoho-xo.vercel.app/`.
