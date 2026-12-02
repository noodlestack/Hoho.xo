# ASCII Tree Renderer Research & Benchmark Specification

Date: **2026-12-02**  
Status: **Pre-code architecture analysis complete; live `/dev/bench` measurements will be recorded in Section 4 during Phase D.**

---

## 1. Workload & Product Requirements

Hoho.xo's hero renderer must simultaneously satisfy five constraints that rarely coexist in off-the-shelf ASCII demos:

1. **Volumetric 3D Conifer Point Cloud (`~6,600` points dense / `~3,400` compact)**:
   - Lit-form foliage (surface normal Lambertian shading + depth norm + blue-noise/Bayer threshold dithering mapped to measured glyph ink density and a 4-step single-hue palette ramp).
   - Sparse saturated fairy lights with smooth phase twinkle and selective soft bloom halos, continuous helical garland, height-weighted wind sway, snow/aurora/starfield scenery, ground glow, and glowing apex topper.
   - Up to `100` interactive vector jewel ornaments with `>= 24px` touch hit targets, unread halos, arrival drop + damped pendulum physics, and hover/focus states.
2. **Guaranteed Scannable QR Morph (`≤ 1.2s` radial wave)**:
   - Every dark module of the live QR matrix (`qrcode` ECC Level M) maps 1:1 to cloud points (`src/lib/qr-tree.ts`) and lands on a crisp **4-module quiet-zone** card that scans reliably on real iOS/Android phone cameras.
3. **Smoothness on Throttled Mobile**:
   - Target `≥ 55 fps` (`≤ 18.1 ms`) on a 2022 laptop (`1×`) and `≥ 45 fps` (`≤ 22.2 ms`) under Chrome DevTools `4×` CPU throttle (`6×` graceful tier step-down without frame freezes).
4. **Strict Accessibility & Progressive Enhancement**:
   - Instant static ASCII placeholder (`STATIC_FALLBACK_ASCII`) before dynamic chunk hydration (zero blank flash, `CLS = 0`), deterministic `?static=1` test mode, `prefers-reduced-motion` static frame (`0` continuous `requestAnimationFrame` drain), and automatic fallback if WebGL context creation fails or is lost.
5. **Tight Bundle Budget**:
   - Initial route JS `≤ ~170 KB` gzipped excluding the lazy-loaded `dynamic()` renderer chunk; zero `150 KB+` 3D engine bloat (`three` skipped).

---

## 2. Candidate Architecture Comparison

All four required candidates will be implemented side-by-side inside the dev-only benchmark harness (`/dev/bench`, excluded from production builds via `notFound()` in `NODE_ENV === "production"` + dynamic dev-only module boundary) driving the **exact same 6,600-point cloud and deterministic camera orbit + QR morph timeline**:

| Criterion                                          | Candidate 1: Current Batched Canvas2D `fillText`                                                                                | Candidate 2: Canvas2D Pre-Rendered Glyph Atlas (`drawImage`)                                                                                 | Candidate 3: WebGL2 Instanced Quads + Glyph Atlas (`gl.drawArraysInstanced`)                                                                                                                                                                                                                   | Candidate 4: WebGL2 Offscreen 3D Scene + Fullscreen ASCII Post-Process Shader                                                                |
| :------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- |
| **Core Mechanism**                                 | CPU 3D projection + Z-buffer grid (`cols × rows`), grouped by color/alpha, calling `ctx.fillText(ch, x, y)` per occupied cell   | CPU 3D projection + Z-buffer grid, blitting pre-tinted `(glyph × color)` tiles from an offscreen `<canvas>` sprite sheet via `ctx.drawImage` | Single pre-baked RGBA glyph atlas texture (`JetBrains Mono` + half-block/sparkle glyphs); 1 interleaved `Float32Array` instance buffer (`x, y, size, glyphIdx, rgba`) drawn in **1 GPU call** (`gl.drawArraysInstanced`) + 2D overlay/composite for crisp QR finder card & ornament hit labels | Low-poly cones/spheres rendered to FBO, then quantized by a fullscreen GLSL ES 3.00 fragment shader (`luminance → glyph UV`)                 |
| **CPU Main-Thread Cost**                           | **High** (`1,500–3,200` `fillText` calls/frame invoke browser FreeType/DirectWrite glyph shaping & subpixel AA synchronization) | **Low–Moderate** (eliminates text rasterization; `drawImage` blits cached bitmaps `2.5×–4×` faster than `fillText` on Chromium/Blink)        | **Very Low** (tight typed-array math loop + single `gl.bufferSubData` upload + `1` instanced draw call; zero per-cell Canvas2D API marshaling)                                                                                                                                                 | **Very Low** (GPU bound), _except_ requires separate CPU projection for interactive ornament hit-testing anyway                              |
| **QR Morph Crispness & Scannability**              | **Excellent** (exact module coordinates + crisp Canvas2D rounded quiet-zone card)                                               | **Excellent** (identical exact module coordinates + crisp quiet-zone card)                                                                   | **Excellent** (instanced quads morph radially from 3D `x,y,z` to exact 2D QR module coordinates at sub-pixel precision!)                                                                                                                                                                       | **Weak / Risky** (post-processing a 3D FBO through an ASCII cell grid quantizes QR module edges unless bypassed by a second non-shader pass) |
| **Visual Richness (Lit Foliage, Bloom, Sub-cell)** | Good, limited by cell-grid resolution and `fillText` budget                                                                     | Very good; pre-baked soft glow sprites + half-block (`▀`/`▄`) or Braille (`U+2800`) sub-cell tiles cost zero extra raster time               | **Best**: per-point continuous scale/depth perspective, additive soft fairy-light bloom quads in the same or second instanced pass, zero grid-snapping jitter during rotation                                                                                                                  | Good atmospheric CRT/shader look, but loses authentic per-point 3D volumetric particle motion                                                |
| **Fallback & Context-Loss Safety**                 | Native everywhere                                                                                                               | Native everywhere (ideal automatic fallback if WebGL2 is unavailable/lost!)                                                                  | Requires `webglcontextlost` listener → seamless fallback to Candidate 2                                                                                                                                                                                                                        | Fails completely without WebGL                                                                                                               |
| **Extra Dependency Size**                          | `0 KB`                                                                                                                          | `0 KB`                                                                                                                                       | **`0 KB`** (written in ~260 LOC raw WebGL2 TypeScript, no `three`/`ogl`)                                                                                                                                                                                                                       | `0 KB` (raw WebGL2) or `+155 KB` (`three`)                                                                                                   |

---

## 3. Preliminary Hypothesis (To Confirm by Measurement in Phase D)

Our engineering hypothesis going into `/dev/bench`:

- **Candidate 3 (Zero-dependency WebGL2 Instanced Glyph Atlas)** paired with **Candidate 2 (Canvas2D Pre-Rendered Glyph Atlas)** as an automatic context-loss / no-WebGL2 fallback (sharing the exact same framework-agnostic `features/tree/engine` math, glyph-atlas generator, ornament layout, and QR morph) will deliver the lowest p95 frame time under `4×` and `6×` CPU throttling at **`< 8 KB` gzipped** renderer overhead, while keeping `100%` QR scannability.
- **Decision rule**: We will NOT assume Candidate 3 wins. In Phase D we will build `/dev/bench` with all 4 candidates, run automated Playwright + CDP `Emulation.setCPUThrottlingRate` (`1×`, `4×`, `6×`) across identical `6,600`-point camera & QR-morph sweeps, and pick strictly from the measured table below.

---

## 4. Measured Benchmark Results (`/dev/bench` — To Be Populated in Phase D)

> _Placeholder table — Phase D will populate exact measured mean ms, p95 ms, FPS, JS heap MB, and gzipped chunk KB across `1×`, `4×`, and `6×` CPU throttling before shipping the production renderer._

| Candidate                           | 1× Mean / p95 (ms) | 4× Mean / p95 (ms) | 6× Mean / p95 (ms) | JS Heap Delta (MB) | Gzipped Chunk Cost | QR Scan Verified | Verdict |
| :---------------------------------- | :----------------- | :----------------- | :----------------- | :----------------- | :----------------- | :--------------- | :------ |
| 1. Canvas2D `fillText` (Baseline)   | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD_            | _TBD_   |
| 2. Canvas2D Glyph Sprite Atlas      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD_            | _TBD_   |
| 3. WebGL2 Instanced Glyph Atlas     | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD_            | _TBD_   |
| 4. WebGL2 Post-Process ASCII Shader | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD Phase D_      | _TBD_            | _TBD_   |
