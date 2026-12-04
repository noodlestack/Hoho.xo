<div align="center">

![Hoho.xo Banner](docs/assets/banner.png)

# Hoho.xo

### Plant your 3D ASCII holiday tree. Share one QR or bio link. Unfold secret letters on Christmas.

_Crafted by [noodlestack](https://github.com/noodlestack) · Powered by **Python 3.12 · FastAPI · Jinja2 · WebGL2**_

[![Live App](https://img.shields.io/badge/Live_App-hoho--xo.vercel.app-F5C451?style=for-the-badge&logo=vercel&logoColor=0B0D12)](https://hoho-xo.vercel.app)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-B83238?style=for-the-badge)](LICENSE)

<br />

[**Make your tree in 10 seconds →**](https://hoho-xo.vercel.app) · [**Architecture**](#how-it-works) · [**Visual Showcase**](#visual-showcase) · [**Self-Hosting & Vercel**](#deployment) · [**Security & Privacy**](SECURITY.md)

</div>

---

## Why Hoho.xo?

1. **WebGL2 Instanced ASCII Tree & Instant QR Morph** — Zero-dependency WebGL2 instanced glyph-atlas renderer (`public/js/tree-renderer.js`, `3.1×` faster than `fillText` under mobile CPU throttling) with automatic 2D fallback. Press `Q` or tap the sky to radial-wave morph your spinning 3D conifer into a high-contrast scannable QR card (`/t/[handle]`).
2. **True Visitor Anonymity (Zero Sign-In)** — Visitors pick from **16 ornament decorations** and hang an anonymous note without creating an account. Public `/t/[handle]` and `GET /api/trees/[handle]` responses strictly omit message text, read timestamps, and muted words.
3. **Owner Auth + Optional Google Recovery** — Claim your `@handle` with a salted `scrypt` password (`HttpOnly` cookie), or optionally link **Google Sign-In** (PKCE `S256`) for cross-device recovery. Google recovery stores **only** an irreversible `HMAC-SHA256` digest of Google's opaque `sub` — never your email, name, or photo — with one-click **Disconnect Google** and **Delete my tree and data**.
4. **100% Self-Hosted CC0 Audio & 10 Holiday Classics** — Three bundled `< 25 KB` CC0 WAV UI cues (`public/audio/{drop,open,qr}.wav`) plus 10 Public Domain carols synthesized live via Web Audio (`Warm Carillon` & `Celesta Music Box`) under a strict `default-src 'self'` CSP.
5. **Instagrammable 4K Cards, 6.6s Story Loop Video & Lock-Screen Wallpaper** — Export **4K Story/Post/Square PNGs** (Link-Sticker safe), record a **6.6s looping 9:16 Tree→QR morph video** (`.mp4`/`.webm`), or save a clean **1170×2532 Phone Wallpaper PNG** via Web Share API or direct download.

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
    Scan["Scan QR / Tap Bio Link"] --> Write["Write Anonymous Note + Pick Ornament"]
    Write --> Hang["POST /api/trees/handle/messages"]
  end

  subgraph FastAPI["Python 3.12 FastAPI + Jinja2 (Vercel)"]
    Hang --> Mod["Local Moderation + Salted IP Rate Limit"]
    Mod --> KV[("Upstash Redis KV (hoho:v2:*) / JSON Store")]
    SSR["Jinja2 SSR + Pillow Dynamic 1200x630 OG"] --> Visitor
  end

  subgraph Owner["Tree Owner (/ · Scrypt Password + Optional Google PKCE)"]
    KV -->|"HttpOnly Cookie"| Tree["Tap Glowing Ornament on WebGL2 Tree"]
    Tree --> Letter["Unfold Cream Stationery Letter"]
    Letter --> Export["4K PNG · 6.6s 9:16 Video · Wallpaper PNG"]
  end
```

---

## Quick Start (Python 3.12 + `uv`)

Requires **Python 3.12+** and [`uv`](https://docs.astral.sh/uv/):

```bash
uv sync --python 3.12
uv run uvicorn app.main:app --reload --port 3000
```

Open `http://localhost:3000` to plant your tree, visit `http://localhost:3000/t/<handle>` as an anonymous friend, and open **Mail** to unfold letters.

### Verification Suite

```bash
uv run ruff check app tests   # Strict Python 3.12 lint
uv run pytest -v              # Security, privacy boundary, OAuth & API integration tests
```

---

## Deployment (Vercel Python Runtime + Upstash Redis)

Hoho.xo deploys natively on **Vercel's Python 3.12 runtime** via `pyproject.toml` (`[tool.vercel] entrypoint = "app.main:app"`) and `vercel.json`.

Configure environment variables in Vercel (see [`.env.example`](.env.example)):

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical origin (e.g. `https://hoho-xo.vercel.app`) |
| `HOHO_IP_SALT` | Yes | Secret salt for HMAC-SHA256 IP rate-limit hashes & session signing |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Yes (Prod) | Durable serverless Redis KV (`hoho:v2:*`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `BETTER_AUTH_SECRET` | Optional | Enables optional Google Sign-In owner recovery (`/api/auth/callback/google`) |
| `BETTER_AUTH_URL` | Optional (Prod) | Canonical OAuth callback origin (`https://hoho-xo.vercel.app`) |

Verify deployment health at `/api/health` → `{ "ok": true, "runtime": "python-fastapi", "storage": "kv", "durable": true }`.

---

## Documentation & License

- [**PRODUCT.md**](PRODUCT.md) · [**SECURITY.md**](SECURITY.md) · [**THIRD_PARTY.md**](THIRD_PARTY.md) · [**CHANGELOG.md**](CHANGELOG.md) · [**docs/setup-log.md**](docs/setup-log.md)

Released under the [**MIT License**](LICENSE). Made by [**noodlestack**](https://github.com/noodlestack).
