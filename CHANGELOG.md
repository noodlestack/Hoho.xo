# Changelog

All notable changes to **Hoho.xo** are documented in this file following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.0] — 2026-12-04 · Python 3.12 FastAPI + Jinja2 Rebuild, WebGL2 Tree, Self-Hosted Assets & Google Recovery

### Added

- **Full Python 3.12 FastAPI + Jinja2 Backend (`app/`)**: Replaced Next.js with a lean, zero-bloat Python FastAPI application deployed natively on Vercel (`pyproject.toml` + `vercel.json`), preserving 100% compatibility with existing Upstash Redis (`hoho:v2:*`) records and `scrypt` password hashes.
- **WebGL2 Instanced Quads + Glyph Atlas Renderer (`public/js/tree-renderer.js`)**: Custom zero-dependency WebGL2 instanced ASCII conifer renderer with radial-wave QR morph (`/api/qr`) and automatic 2D Canvas fallback.
- **Self-Hosted SIL OFL Fonts & CC0 Audio (`public/fonts/`, `public/audio/`)**: Bundled `Figtree`, `Instrument Serif`, `JetBrains Mono`, and `Caveat` `.woff2` files plus three `< 25 KB` CC0 WAV UI cues and 10 Public Domain holiday carols (`Warm Carillon` & `Celesta Music Box`) under a strict `default-src 'self'` CSP.
- **Instagrammable Exports (`public/js/share-export.js`)**: Link-Sticker-safe 4K Story/Post/Square PNGs, 6.6s looping 9:16 Tree→QR morph video, Letter Story cards with optional `140`-char reply, and clean `1170×2532` Phone Wallpaper PNG export.
- **Optional Google Sign-In Owner Recovery (`app/oauth.py`)**: Stateless PKCE `S256` Google OAuth storing only `HMAC-SHA256(sub)` (never email, name, or photo), owner-cookie-gated linking (`POST /api/trees/{handle}/oauth`), **Disconnect Google**, and **Delete my tree and data** (`DELETE /api/trees/{handle}`).
- **Server-Side Dynamic OG Images (`app/og_and_qr.py`)**: Pillow-rendered `1200×630` dark editorial OpenGraph PNGs cached with `s-maxage=60, stale-while-revalidate=300`.

## [0.2.0] — 2026-11-28 · Holiday Letter Choreography, Account Login & 4K Exports

- Guided 2-step onboarding, scrypt password auth, envelope unfold animation, and 4K/1080p60 exports.

## [0.1.0] — Initial Release · 3D ASCII Tree, Jewel Ornaments & Privacy Hardening

- Volumetric 3D ASCII Christmas tree canvas, 16 ornament sprites, 10 color themes, and private HttpOnly Mail inbox.
