<div align="center">

<img src="assets/brand/logo.svg" alt="Hoho.xo" width="320" />

<br />

### Happy Holidays! Plant your interactive 16-bit pixel holiday tree. Share one QR or bio link. Unfold secret letters on Christmas.

_Crafted by [noodlestack](https://github.com/noodlestack) · Powered by **Python 3.12 · FastAPI · Jinja2 · WebGL2 & 16-Bit Pixel Canvas**_

[![Live App](https://img.shields.io/badge/Live_App-hoho--xo.vercel.app-E8BE5A?style=for-the-badge&logo=vercel&logoColor=07080D)](https://hoho-xo.vercel.app)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-2A6D50?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Ko-fi](https://img.shields.io/badge/Buy_Mochi_a_Warm_Milk_$1-Ko--fi-C53B41?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/noodlestack)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155?style=for-the-badge)](LICENSE)

<br />

[**Plant your tree in 10 seconds →**](https://hoho-xo.vercel.app) · [**What's Inside**](#whats-inside) · [**Visual Showcase**](#visual-showcase) · [**Architecture**](#how-it-works) · [**Self-Hosting & Vercel**](#deployment) · [**Security & Privacy**](SECURITY.md)

<br />

![Hoho.xo Live Hero](docs/assets/banner.png)

</div>

---

## What's Inside

- **16-Bit Pixel-Art Holiday Tree, 5 Toppers & 4 Shapes**
  - Crisp `imageSmoothingEnabled = false` **16-bit pixel-art conifer** ([`public/js/tree-renderer.js`](public/js/tree-renderer.js)) with stair-stepped pine bough tiers, ambient-occlusion shadows, warm volumetric tree-light snow glow, frosted snow caps, draped golden garland, twinkling fairy lights, crimson-and-gold tree skirt, and wrapped pixel gift boxes.
  - Customize the focal point with **5 pixel tree toppers** (`Star`, `Angel`, `Ribbon Bow`, `Snowflake`, `Crown`), **4 tree shapes** (`Classic`, `Tall Pine`, `Full & Cozy`, `Layered`), **10 color palettes**, **3 cozy glow styles** (`Crisp Pixel`, `Starlight`, `Cozy Night`), and a **live Christmas countdown** that automatically rolls over to next Christmas after Dec 25.
  - **Physically Branch-Attached Pendulum Ornaments**: Every ornament hangs from an exact branch pin with a gold clasp ring, twine, crown cap, pine contact shadow, and damped spring sway.

- **Mochi the Roaming Pixel Cat (75+ Languages!) & \$1 Ko-fi Milk Shop**
  - **Mochi** — a cozy red-scarfed 16-bit pixel cat — roams along the curved snow hill beside its milk bowl with 2.5D ground elevation, obstacle avoidance, Y-sorting, happy hop physics, floating pixel hearts, and **300+ auto-random global meme & slang dialogues across 75+ languages** ([`public/js/mochi-dialogues.js`](public/js/mochi-dialogues.js)) spoken automatically while roaming and whenever petted!
  - Tapping the milk bowl (or double-tapping Mochi) opens **Mochi's Milk Shop** linked to [Ko-fi (`ko-fi.com/noodlestack`, starting at \$1)](https://ko-fi.com/noodlestack), backed by `GET /api/milk-supporters` and verified `POST /api/kofi/webhook` so real Ko-fi donations fill Mochi's bowl and display supporters on the Milk Wall.

- **8 Curved-Ground Winter Worlds & Living Hearth**
  - `Arctic Aurora`, `Timber Cabin`, `Midnight City`, `Pine Forest`, `Snowglobe`, `Frozen Lake`, `Cozy Hearth`, and `Sakura Dusk` — every prop snaps 1:1 to the snow-hill curve with zero overlapping elements across desktop, tablet, and mobile.
  - **Living Hearth Toggle**: Activates both a flickering amber hearth glow with rising embers on the stage and warm procedural fireplace crackle audio routed through master volume & mute controls.

- **Two-Flap Wax-Sealed SVG Envelope & Tactile Stationery Letters**
  - Visitors hang ornaments on `/t/<handle>` with **zero sign-in required**, choosing from **16 MIT-licensed ornament SVGs**, **6 stationery paper themes** (`Warm Cotton`, `Midnight Pine`, `Vintage Kraft`, `Frosted Sky`, `Holly Berry`, `Candle Gold`), and **4 wax seals** (`✦`, `♥`, `❄`, `▲`).
  - Breaking the crimson wax seal triggers a golden sparkle burst, cleanly folds open the sealed two-flap SVG envelope, and glides the stationery card upward before revealing the full letter — with optional sender nickname, **one-time burn-after-reading** (`/reveal`), **Christmas Day Seal** (server-enforced lock until Dec 25), visitor draft autosave, handwriting/rounded font toggle, and clean **Print / PDF** output.
  - Live ornament drops stream onto the tree in real time via FastAPI Server-Sent Events (`/api/trees/<handle>/stream`).

- **NGL-Style Theme-Matched QR Code, Privacy Modes & 4K Social Exports**
  - **Theme-Matched Scannable QR**: Morph your tree into a high-contrast (`>12:1`) theme-colored QR card redirecting straight to your `/t/<handle>` anonymous inbox link, with a 1-tap **Download QR PNG** action.
  - **3 Privacy Modes**: `Private link` (default, `noindex`), `Invite-only` (rotatable 6-char code via `POST /api/trees/<handle>/invite/rotate`, never leaked in public JSON), and `Public` (`index, follow`).
  - **Owner Auth + Zero-PII Google Recovery**: Salted `scrypt` passwords (`HttpOnly` cookies), live `@handle` availability checks (`GET /api/handles/check`), and optional **Google Sign-In** (PKCE `S256`) storing only an irreversible `HMAC-SHA256` subject digest — never your email, name, or photo.
  - **Spotify Connect + 10 Public-Domain Carols**: Embed any `open.spotify.com` track, album, or playlist, or play 10 locally synthesized Web Audio carols (`Warm Carillon` & `Music Box`) with volume/mute controls.
  - **1080p HD & 4K Ultra Exports**: Export **9:16 Reels**, **4:5 Post**, **1:1 Square**, **16:9 YouTube**, **1170×2532 Phone Wallpaper**, **Standalone QR PNG**, and **6.6s Tree→QR Loop Video**, plus direct share links (Native Web Share, X, WhatsApp, Facebook, Email) and server-side `1200×630` OG PNGs with embedded QR.

- **Full Responsive Parity Across Every Device**
  - Self-hosted variable **`Fredoka`** (cutesy rounded display), **`Nunito`** (warm UI body), and **`Caveat`** (handwriting) fonts.
  - Audited across **Phone (`360×780`, `375×812`)**, **Tablet (`768×1024`, `862×746`)**, **Laptop (`1280×800`, `1440×900`)**, and **Desktop (`1920×1080`)** with `0px` horizontal overflow, `>= 44×44px` mobile touch targets, two-finger pinch-to-zoom, and full feature access on every viewport.

---

## Meet Mochi & Visual Showcase

<div align="center">

<img src="docs/assets/mochi-avatar.png" alt="Mochi the Pixel Cat" width="180" />

_Mochi roams the snowy meadow speaking **300+ global meme & slang lines across 75+ languages** — tap to pet or buy Mochi a **\$1 Warm Milk** on [Ko-fi](https://ko-fi.com/noodlestack)!_

</div>

<br />

![Hoho.xo Live Tour](docs/assets/demo.gif)

| Cozy Hearth & Living Embers (`1440×900`) | Top-Down Pixel Wreath (`1440×900`) |
| :---: | :---: |
| ![Cozy Hearth](docs/assets/hearth.png) | ![Top-Down Pixel Wreath](docs/assets/top-view.png) |

| Theme-Matched Scannable QR (`1440×900`) | Sealed Two-Flap SVG Envelope (`1440×900`) |
| :---: | :---: |
| ![Scannable QR](docs/assets/qr.png) | ![Sealed SVG Envelope](docs/assets/mail.png) |

<div align="center">

**Mobile Parity (`375×812` · `0px` Overflow · `>= 44×44px` Touch Targets)**

<img src="docs/assets/mobile.png" width="280" alt="Hoho.xo Mobile View" />

</div>

---

## How It Works

```mermaid
flowchart LR
  subgraph Visitor["Visitor (/t/handle · Zero Sign-In)"]
    Scan["Scan NGL-Style QR / Tap Bio Link"] --> Compose["Pick Ornament, Stationery & Wax Seal"]
    Compose --> Hang["POST /api/trees/handle/messages"]
  end

  subgraph FastAPI["Python 3.12 FastAPI + Jinja2 (Vercel)"]
    Hang --> Mod["Invite Check + Sanitizer + Salted IP Rate Limit"]
    Mod --> KV[("Upstash Redis KV (hoho:v2:*) / JSON Store")]
    Mod --> SSE["Live SSE Stream (/stream)"]
    Kofi["Ko-fi Webhook (/api/kofi/webhook)"] --> KV
    SSR["Jinja2 SSR + Pillow 1200x630 OG w/ QR"] --> Visitor
  end

  subgraph Owner["Tree Owner (/ · Scrypt + Optional Google PKCE)"]
    KV -->|"HttpOnly Cookie"| Tree["Tap Attached Ornament or Pet Mochi Pixel Cat"]
    SSE --> Tree
    Tree --> Letter["Break Wax Seal · Two-Flap SVG Envelope · Print/PDF"]
    Letter --> Export["4K PNG · 16:9 · 6.6s Video · Wallpaper · Theme QR"]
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
uv run pytest -v                                               # Auth, privacy, invite-only, Ko-fi milk webhook & OG tests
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
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `BETTER_AUTH_SECRET` | Optional | Optional Google Sign-In owner recovery (`/api/auth/callback/google`) |
| `BETTER_AUTH_URL` | Optional (Prod) | Canonical OAuth callback origin (`https://hoho-xo.vercel.app`) |
| `NEXT_PUBLIC_KOFI_URL` | Optional | HTTPS Ko-fi URL shown in Mochi's Milk Shop (`https://ko-fi.com/noodlestack`) |
| `KOFI_VERIFICATION_TOKEN` | Optional | Verifies `POST /api/kofi/webhook` to fill Mochi's milk bowl in real time |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional | GA4 Measurement ID (`G-...`) with dynamic CSP allowlisting |

Verify deployment health at `/api/health` → `{ "ok": true, "runtime": "python-fastapi", "storage": "kv", "durable": true }`.

---

## Support, Documentation & License

- **Buy Mochi a Milk**: Enjoying Hoho.xo? Help fill Mochi's milk bowl and keep the holiday lights glowing on [**Ko-fi (`ko-fi.com/noodlestack`)**](https://ko-fi.com/noodlestack). Hoho.xo stays 100% free, ad-free, and never gates letters behind donations.
- **Docs**: [**PRODUCT.md**](PRODUCT.md) · [**SECURITY.md**](SECURITY.md) · [**THIRD_PARTY.md**](THIRD_PARTY.md) · [**CHANGELOG.md**](CHANGELOG.md) · [**docs/design-system.md**](docs/design-system.md) · [**docs/setup-log.md**](docs/setup-log.md)

Released under the [**MIT License**](LICENSE). Made by [**noodlestack**](https://github.com/noodlestack).
