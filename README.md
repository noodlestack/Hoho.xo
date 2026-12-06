<div align="center">

<img src="assets/brand/logo.svg" alt="Hoho.xo" width="320" />

<br />

### Plant your 3D ASCII holiday tree. Share one QR or bio link. Unfold secret letters on Christmas.

_Crafted by [noodlestack](https://github.com/noodlestack) · Powered by **Python 3.12 · FastAPI · Jinja2 · WebGL2**_

[![Live App](https://img.shields.io/badge/Live_App-hoho--xo.vercel.app-E8BE5A?style=for-the-badge&logo=vercel&logoColor=07080D)](https://hoho-xo.vercel.app)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-2A6D50?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Ko-fi](https://img.shields.io/badge/Support_on_Ko--fi-noodlestack-C53B41?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/noodlestack)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155?style=for-the-badge)](LICENSE)

<br />

[**Plant your tree in 10 seconds →**](https://hoho-xo.vercel.app) · [**Features**](#whats-inside) · [**Visual Showcase**](#visual-showcase) · [**Architecture**](#how-it-works) · [**Self-Hosting & Vercel**](#deployment) · [**Security & Privacy**](SECURITY.md)

<br />

![Hoho.xo Preview](assets/social/og-preview.png)

</div>

---

## What's Inside

- **Interactive WebGL2 3D ASCII Tree & 8 Planted Winter Worlds**
  - Custom zero-dependency WebGL2 instanced glyph-atlas renderer ([`public/js/tree-renderer.js`](public/js/tree-renderer.js)) with automatic 2D Canvas fallback and GPU quality presets (`Auto`, `High`, `Calm / Low` + `deviceMemory` auto-scaling).
  - **8 Winter Environments**: `Arctic Aurora`, `Timber Cabin`, `Midnight City`, `Pine Forest`, `Snowglobe`, `Frozen Lake`, `Cozy Hearth`, and `Sakura Dusk` — zoom-locked so the tree stays planted naturally in its world.
  - **5 Real-Time Shader Modes**: `ASCII`, `4×4 Bayer Dither`, `CRT Phosphor`, `3D Starlight Nebula`, and `Cozy Dim`.
  - **Live Stage Controls**: Smooth drag-to-orbit, mobile two-finger pinch-to-zoom, rocket fireworks, scatter/reassemble burst, snowfall density slider (`0–200%`), pause-motion toggle, reduced-motion support, and **Clean Snapshot Mode** (`Esc` to restore UI).
  - **Instant QR Morph**: Tap the sky or toggle **QR** to radial-wave morph your spinning 3D conifer into a high-contrast scannable QR card (`/t/<handle>`).

- **Tactile Stationery Letters & Anonymous Ornaments**
  - Visitors hang ornaments on `/t/<handle>` with **zero sign-in required**, picking from **16 MIT-licensed ornament SVGs**, **6 stationery paper themes** (`Warm Cotton`, `Midnight Pine`, `Vintage Kraft`, `Frosted Sky`, `Holly Berry`, `Candle Gold`), and **4 wax seals** (`✦`, `♥`, `❄`, `▲`).
  - Supports **anonymous mode** or an optional sign-off nickname, **one-time burn-after-reading** letters (`/reveal`), **Christmas Day Seal** (server-enforced lock until Dec 25), visitor draft autosave, handwriting/serif toggle, and clean **Print / PDF** output.
  - Real-time ornament drops stream directly onto the live 3D tree via FastAPI Server-Sent Events (`/api/trees/<handle>/stream`).

- **Privacy-First Visibility & Account Recovery**
  - **3 Tree Privacy Modes**:
    - `Private link` (default, `noindex, nofollow`) — only people with the link.
    - `Invite-only` (`noindex, nofollow`) — enforces a rotatable 6-character invite code (`POST /api/trees/<handle>/invite/rotate`); invite codes are never exposed in public tree payloads.
    - `Public` (`index, follow`) — open holiday link.
  - Owner authentication uses salted `scrypt` passwords (`HttpOnly`, `SameSite=Lax` cookies) plus optional **Google Sign-In** (PKCE `S256`) that stores **only** an irreversible `HMAC-SHA256` digest of Google's opaque `sub` — never your email, name, or avatar — with a multi-tree switcher, one-click Disconnect, and permanent tree deletion.
  - Strict public serializer boundary (`to_public_tree_data` in [`app/store.py`](app/store.py)) guarantees message bodies, read timestamps, invite codes, and muted words never appear in `/t/<handle>` or `GET /api/trees/<handle>`.

- **Spotify Connect + Self-Hosted Holiday Music Box**
  - Import any `open.spotify.com` track, album, or playlist via Spotify's official embed, or pick from 1-click holiday presets.
  - Built-in **10 traditional public-domain carols** synthesized locally in Web Audio (`Warm Carillon` & `Music Box` + procedural fireplace hearth crackle), master volume slider, mute toggle with smooth gain ramp, and three `< 25 KB` self-hosted CC0 WAV UI cues.

- **4K Social Exports, 6.6s Loop Video & Multi-Platform Sharing**
  - Export **1080p HD** or **4K Ultra** PNG cards in **9:16 Reels**, **4:5 Post**, **1:1 Square**, **16:9 YouTube**, and **1170×2532 Phone Wallpaper** — with optional scannable ECC-M QR badge toggle, 1-tap standalone QR PNG, and **6.6s Tree→QR WebM/MP4 loop video**.
  - Direct share buttons for **Native Web Share**, **X**, **WhatsApp**, **Facebook**, **Email**, and **Copy Link**, backed by dynamic server-rendered `1200×630` Open Graph PNG previews with an embedded QR plate (`/t/<handle>/opengraph-image`).

---

## Visual Showcase

![Hoho.xo Live Demo](docs/assets/demo.gif)

| Creator Studio (`1440×900`) | Scannable QR Morph (`1440×900`) |
| :---: | :---: |
| ![Creator Studio](docs/assets/studio.png) | ![Scannable QR](docs/assets/qr.png) |

| Holiday Stationery Letter (`1440×900`) | Mobile Visitor Letterbox (`390×844`) |
| :---: | :---: |
| ![Stationery Letter](docs/assets/mail.png) | <img src="docs/assets/visitor-composer.png" width="260" alt="Mobile Visitor Letterbox" /> |

---

## How It Works

```mermaid
flowchart LR
  subgraph Visitor["Visitor (/t/handle · Zero Sign-In)"]
    Scan["Scan QR / Tap Bio Link"] --> Compose["Pick Ornament, Stationery & Wax Seal"]
    Compose --> Hang["POST /api/trees/handle/messages"]
  end

  subgraph FastAPI["Python 3.12 FastAPI + Jinja2 (Vercel)"]
    Hang --> Mod["Invite Check + Sanitizer + Salted IP Rate Limit"]
    Mod --> KV[("Upstash Redis KV (hoho:v2:*) / JSON Store")]
    Mod --> SSE["Live SSE Stream (/stream)"]
    SSR["Jinja2 SSR + Pillow 1200x630 OG w/ QR"] --> Visitor
  end

  subgraph Owner["Tree Owner (/ · Scrypt + Optional Google PKCE)"]
    KV -->|"HttpOnly Cookie"| Tree["Tap Glowing Ornament on 3D Tree"]
    SSE --> Tree
    Tree --> Letter["Break Wax Seal · Unfold Stationery · Print/PDF"]
    Letter --> Export["4K PNG · 16:9 · 6.6s Video · Wallpaper · Standalone QR"]
  end
```

---

## Quick Start (Python 3.12 + `uv`)

Requires **Python 3.12+** and [`uv`](https://docs.astral.sh/uv/):

```bash
uv sync --python 3.12
uv run uvicorn app.main:app --reload --port 3000
```

Open `http://localhost:3000` to plant your tree, visit `http://localhost:3000/t/<handle>` as an anonymous visitor, and open **Mail** to unwrap letters.

### Verification & Asset Scripts

```bash
uv run ruff check app tests scripts/generate_brand_assets.py   # Python 3.12 lint
node --check public/js/app.js public/js/tree-renderer.js public/js/share-export.js public/js/audio-engine.js
uv run pytest -v                                               # Auth, privacy, invite-only, hardening & OG tests
uv run python scripts/generate_brand_assets.py                 # Regenerate brand SVGs & social/4K promo PNGs
```

---

## Deployment (Vercel Python Runtime + Upstash Redis)

Hoho.xo deploys natively on **Vercel's Python 3.12 runtime** via [`pyproject.toml`](pyproject.toml) (`[tool.vercel] entrypoint = "app.main:app"`) and [`vercel.json`](vercel.json).

Configure environment variables in Vercel (see [`.env.example`](.env.example)):

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical origin (e.g. `https://hoho-xo.vercel.app`) |
| `HOHO_IP_SALT` | Yes | Secret salt for HMAC-SHA256 IP rate-limit hashes & session signing |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Yes (Prod) | Durable serverless Redis KV (`hoho:v2:*`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `BETTER_AUTH_SECRET` | Optional | Enables optional Google Sign-In owner recovery (`/api/auth/callback/google`) |
| `BETTER_AUTH_URL` | Optional (Prod) | Canonical OAuth callback origin (`https://hoho-xo.vercel.app`) |
| `NEXT_PUBLIC_KOFI_URL` | Optional | HTTPS Ko-fi URL shown inside the opt-in Support modal (zero scripts on tree page) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional | GA4 Measurement ID (`G-...`) with dynamic CSP allowlisting |

Verify deployment health at `/api/health` → `{ "ok": true, "runtime": "python-fastapi", "storage": "kv", "durable": true }`.

---

## Support, Documentation & License

- **Optional Support**: Enjoying Hoho.xo? You can help keep the holiday lights glowing on [**Ko-fi (`ko-fi.com/noodlestack`)**](https://ko-fi.com/noodlestack). Hoho.xo stays free, ad-free, and never gates letters behind donations.
- **Docs**: [**PRODUCT.md**](PRODUCT.md) · [**SECURITY.md**](SECURITY.md) · [**THIRD_PARTY.md**](THIRD_PARTY.md) · [**CHANGELOG.md**](CHANGELOG.md) · [**docs/design-system.md**](docs/design-system.md) · [**docs/setup-log.md**](docs/setup-log.md)

Released under the [**MIT License**](LICENSE). Made by [**noodlestack**](https://github.com/noodlestack).
