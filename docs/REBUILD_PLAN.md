# Hoho.xo — Research-First Rebuild Plan (`docs/REBUILD_PLAN.md`)

Date: **2026-12-02**  
Baseline Audited: `main` @ `b434232`  
Prerequisites Completed on Disk: [`docs/research/sources.md`](./research/sources.md), [`docs/research/rendering.md`](./research/rendering.md), [`docs/research/design-refs.md`](./research/design-refs.md), [`docs/research/packages.md`](./research/packages.md)

---

## 1. Findings from Auditing `HEAD` (`b434232`)

Before planning changes, we audited `git log`, the live site (`https://hoho-xo.vercel.app/`), every route/store module, Next.js 16 local docs (`node_modules/next/dist/docs/`), and `pnpm audit`:

1. **Already Present & Tested in `HEAD` (Verify & Preserve in Phase C)**:
   - Strict handle parsing (`^[a-z0-9_]{3,20}$`), atomic file/KV per-message storage (`src/lib/store/*`), fail-closed production rate limiting (`@upstash/ratelimit` + HMAC-SHA256 salted IP hashing via `HOHO_IP_SALT`), `HttpOnly` `__Host-` cookie session isolation, `Origin`/`Referer` same-origin CSRF checks (`assertSameOrigin`), self-harm crisis notice (`src/lib/crisis-resources.ts`), moderation word-boundary lexicon (`src/lib/moderation-lexicon.ts`), `src/proxy.ts` `/t/:handle` 404 guard, VAPID Web Push (`src/lib/push.ts`, max 5 devices, 60s coalescing, zero note text), and optional Owner-Studio-only ethical support links.
2. **Defects, Violations & Monoliths Discovered in `HEAD` That This Rebuild Fixes**:
   - **CSP & License Violation (`src/lib/sound.ts` + `next.config.ts`)**: Commit `b434232` hot-linked `https://upload.wikimedia.org` MP3s (including `CC BY 3.0` tracks) and widened `media-src`/`connect-src`. Per Brief §A2, §F, and §K, runtime CSP must be strictly `'self'` with **zero hot-linked assets** and only permissive (**CC0**) self-hosted UI cues (`public/audio/drop.wav`, `open.wav`, `qr.wav`) + our polyphonic Web Audio celesta music box.
   - **Critical Dependency Advisory (`pnpm audit`)**: Transitive `cross-spawn <7.1.0` (`GHSA-ghv9-86vm-4v8m`) under `eslint` — will be patched via `pnpm.overrides` so `pnpm audit` passes with `0` vulnerabilities.
   - **Oversized Monoliths**: `src/lib/share-card.ts` (`1,584` lines), `src/lib/sound.ts` (`1,255` lines), `src/app/styles/features-and-letter.css` (`1,100` lines), `src/lib/server-store.ts` (`1,048` lines), `src/components/message-card-sheet.tsx` (`877` lines), `src/lib/ornament-sprites.ts` (`661` lines), and `src/components/hoho-experience.tsx` (`621` lines).
   - **Desktop `1440×900` Onboarding Overflow & Returning Handle UX**: Live browser audit showed the right-hand Creator Hub slightly overflows `900px` height (pushing `Privacy · Terms` below the fold) and defaults returning browsers to `Log In` for `@qa_live_1126`.
   - **Renderer Bottleneck & Eager Bundle Load**: `AsciiTreeCanvas` runs ~2,000+ Canvas2D `fillText` calls per frame and is eagerly bundled instead of lazy-loaded with `next/dynamic` behind an instant zero-CLS static ASCII placeholder.
   - **Missing Google OAuth + Account Lifecycle Controls**: `HEAD` has guest/password cookies, but lacks **Continue with Google** (`better-auth` stateless mode), **Optional Instagram `@handle` plain-text profile link** (no Instagram OAuth), **Disconnect Google**, and **Delete my tree and data** (`DELETE /api/trees/[handle]`).
   - **Story Video Duration & Wallpaper Export**: Story video is currently a 3s clip rather than a **6–8s looping 9:16 growth → twinkle → QR morph** clip (`mp4` where supported, `webm` fallback, Web Share files + download), and lacks a dedicated **Phone Wallpaper PNG export** (clean 9:16 tree without UI chrome).

---

## 2. Target Modular Architecture & Folder Layout

Every new or refactored module will have single-purpose ownership (`< 500` lines per file) while preserving existing `@/lib/*` barrel re-exports where needed so all 80+ existing unit/route tests remain green throughout migration:

```text
src/
├── app/
│   ├── api/
│   │   ├── auth/[...all]/route.ts      # Better Auth stateless Google OAuth handler
│   │   ├── auth/logout/route.ts        # Clears guest/password + Google owner cookies
│   │   ├── health/route.ts             # KV durability & auth readiness probe
│   │   └── trees/                      # Claim, bind-google, disconnect-google, delete-tree, mail, messages, push, supporter
│   ├── dev/bench/                      # Phase D renderer benchmark harness (404/excluded in production)
│   ├── privacy/ & terms/               # Honest disclosures incl. Google opaque subject ID & tree deletion
│   ├── t/[handle]/                     # Mobile-first SSR visitor page + cached dynamic OG image
│   └── styles/                         # Tokenized CSS architecture (< 450 lines per partial)
├── features/
│   ├── tree/                           # Framework-agnostic engine (unit-tested, zero React imports in core)
│   │   ├── engine/                     # Conifer phyllotaxis/cloud math, projection, Bayer/ink-density ramp, QR morph
│   │   ├── atlas/                      # Runtime measured glyph + sub-cell sprite atlas generator
│   │   ├── renderers/                  # (1) fillText, (2) 2D atlas, (3) WebGL2 instanced quads, (4) GLSL post-shader
│   │   └── components/                 # Dynamic-loaded TreeStage + instant zero-CLS StaticTreePlaceholder
│   ├── mail/                           # Private Mail archive, filters, keyboard/swipe reader, letter card, moderation
│   ├── share/                          # 6–8s 9:16 Story video recorder (MP4/WebM), 1080×1920 safe-zone cards, Wallpaper PNG
│   └── auth/                           # Better Auth stateless config, Google bind/disconnect, Delete Tree modal, IG @handle field
├── server/
│   ├── store/                          # KV / Atomic JSON / Memory adapters + contract tests + tree deletion & Google binding
│   └── security/                       # Salted IP hashing, fail-closed rate limits, Origin CSRF, moderation, session verifier
└── proxy.ts                            # Next.js 16 route proxy (/t/:handle 404 guard; auth verified inside every route handler!)
```

---

## 3. Justified Dependency Changes

Full vetting records live in [`docs/research/packages.md`](./research/packages.md):

| Package                          | Version             | License    | Reason                                                                                                                             |
| :------------------------------- | :------------------ | :--------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `better-auth`                    | `1.7.29`            | MIT        | Stateless (`cookieCache` JWE) Google OAuth for Next.js 16 App Router (`/api/auth/callback/google`), zero SQL DB required.          |
| `web-vitals`                     | `6.2.3`             | Apache-2.0 | Dev/benchmark measurement of LCP, INP, and CLS (zero external analytics or visitor tracking).                                      |
| `cross-spawn` (`pnpm.overrides`) | `7.0.6` / `>=7.1.0` | MIT        | Eliminates critical CVE `GHSA-ghv9-86vm-4v8m` in `eslint` dev tree (`pnpm audit` → `0` vulnerabilities).                           |
| `THIRD_PARTY.md`                 | —                   | —          | Tracks every adapted algorithm, Google Font (OFL), and the 3 self-hosted **CC0** UI audio cues (`drop.wav`, `open.wav`, `qr.wav`). |

_(Evaluated and intentionally **not** added: `three`, `ogl`, `regl`, `next-auth` — raw WebGL2 instanced quads + Canvas2D atlas fallback achieves higher mobile FPS at `0 KB` external dependency cost.)_

---

## 4. Phase Order, Branching Strategy & Hard Checkpoints

We work on clean feature branches, verify every phase (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, Playwright e2e + visual + `axe-core`), push preview branches, and merge cleanly phase by phase:

- **Phase A & B (Current — Docs Only)**: `docs/research/{sources,rendering,design-refs,packages}.md` + `docs/research/img/*` + `docs/REBUILD_PLAN.md`.
- **Phase C — Foundations**:
  - Patch `cross-spawn` via `pnpm.overrides` (`pnpm audit` = 0 vulns) and add `pnpm audit` to `.github/workflows/ci.yml` (triggering on PRs + feature branches).
  - Split oversized server/lib modules into `src/server/{store,security}` and `src/features/tree/engine` with unit + contract tests verifying all Brief #1 Phase 1 & 2 security invariants.
- **Phase D — Renderer Benchmark & Upgrade**:
  - Build `/dev/bench` (dev-only, gated from production) comparing all 4 candidates across `6,600` points at `1×`, `4×`, and `6×` CPU throttle via Playwright CDP.
  - Record real frame-time/p95/heap/bundle numbers in `docs/research/rendering.md`, ship the measured winner (with automatic Canvas2D fallback + `next/dynamic` zero-CLS static ASCII placeholder), and verify QR scannability (4-module quiet zone + decoder test).
- **Phase E — Design System & Anti-Slop UI Rebuild**:
  - Document tokens, type scale (`Instrument Serif` + `Figtree` + `JetBrains Mono` + tabular numerals), 3.5% film grain, and motion specs in `docs/design-system.md`.
  - Rebuild Studio, Onboarding, Composer, Mail, and all 8 states (`empty`, `loading`, `error`, `offline`, `rate-limited`, `inbox-paused`, `tree-full`, `no-JS/canvas-failed`) with warm, handcrafted Taglish-friendly microcopy, optional plain-text Instagram `@handle` link, and zero `900px` desktop overflow.
  - Run **3-pass visual self-critique** at `1440×900` and `390×844`, saving before/after screenshots in `docs/polish/`.
- **Phase F — Motion & Self-Hosted CC0 Sound**:
  - Remove all hot-linked `upload.wikimedia.org` URLs from `sound.ts` and `next.config.ts` (`default-src 'self'`).
  - Keep polyphonic Web Audio celesta music box + add 3 tiny self-hosted **CC0** UI cues (`public/audio/{drop,open,qr}.wav`), recorded in `THIRD_PARTY.md`.
  - Add React 19.3 `<ViewTransition>` route transitions + GSAP choreography (`≤ 1.2s` radial QR morph, bottom→top growth, ornament drop/pendulum), strictly honoring `prefers-reduced-motion` (`120ms` fades only) and hidden-tab/offscreen pause.
- **Phase G — Instagrammable Exports & Web Push**:
  - Upgrade Story video generator to a **6–8s looping 9:16 clip** (tree grows → lights twinkle → morphs to scannable QR; MP4 `avc1` where supported by `MediaRecorder`, WebM fallback, PNG fallback; Web Share API with files or download).
  - Refine `1080×1920` Invite (3 layouts), Note, and Reply-on-Story (`140`-char reply) cards with lower-middle Instagram Link Sticker quiet zone + add **Phone Wallpaper PNG export** (clean 9:16 tree, zero UI chrome).
  - Verify cached `next/og` images, manifest maskable icons, and iOS 16.4+ home-screen Web Push install hint.
- **Phase H — Auth (`better-auth` Google Sign-In) & Guarded Account Setup**:
  - Implement guest/password owner cookie + **"Continue with Google"** (`better-auth` stateless mode, optional Facebook flag off by default, never Instagram OAuth).
  - Binding an existing tree requires proving current owner cookie first; persists **only** `{ provider: "google", subjectHash/id, linkedAt }` (never persisting or displaying email; never showing Google name/photo publicly).
  - Add **Disconnect Google** and **Delete my tree and data** (`DELETE /api/trees/[handle]`), and update `/privacy` & `/terms`.
  - **STOP at each explicit Section H3 Checkpoint** (`docs/setup-log.md`):
    1. **Checkpoint 1**: Stop and ask owner's explicit `"go"` before creating/configuring the Google Cloud project & OAuth client.
    2. **Checkpoint 2**: Stop and ask `"go"` before switching Google OAuth Consent Screen from `"Testing"` to `"In production"`.
    3. **Checkpoint 3**: Stop and ask `"go"` before writing any **Production** env var in Vercel.
    4. **Checkpoint 4**: Stop and ask `"go"` before the first **Production** deploy with Google Auth enabled.
- **Phase I — Optimization, Quality Gates, A11y & SEO**:
  - Measure and tune against targets below; evaluate Next.js 16 `reactCompiler`, `cacheComponents`, CSP nonces vs static shell, OffscreenCanvas, and `@next/bundle-analyzer`.
- **Phase J — Deploy, Repo Presentation & Final Report**:
  - Refresh `README.md`, `SECURITY.md`, `THIRD_PARTY.md`, `CHANGELOG.md`, `docs/presentation.md`, banner/social-preview, and final `docs/assets/demo.gif` recorded from the rebuilt app, then deliver Section L Final Report.

---

## 5. Measurable Targets (Section I) & Risk Mitigation

| Metric                                 | Target                                                           | Mitigation / Design Strategy                                                                                                                                   |
| :------------------------------------- | :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lighthouse Mobile**                  | Perf `≥ 90`, A11y `≥ 95`, BP `≥ 95`, SEO `≥ 95`                  | `next/dynamic` renderer chunk + instant static ASCII placeholder + subset `next/font` + zero render-blocking scripts.                                          |
| **Core Web Vitals (`/t/[handle]` 4G)** | `LCP ≤ 2.0s`, `INP ≤ 150ms`, `CLS ≤ 0.02`                        | Fixed stage aspect reservation (`CLS = 0`), SSR public config hydration, WebGL2/atlas offloads main thread for fast `INP`.                                     |
| **Initial Route JS**                   | `≤ ~170 KB` gzip (excl. lazy renderer)                           | Keep `better-auth` out of visitor bundle; tree-shake `lucide-react`; lazy-load `gsap` Flip/Story/Video exporters on interaction.                               |
| **Canvas Frame Rate**                  | `≥ 55 fps` laptop, `≥ 45 fps` mid-range mobile (`4×` throttle)   | Chosen objectively in `/dev/bench` (Phase D) + adaptive DPR cap (`≤ 2`) + automatic `document.hidden` / modal pause.                                           |
| **Security & Privacy**                 | `0` `pnpm audit` vulns; `default-src 'self'`; `0` PII/note leaks | Route-handler session verification (never `proxy.ts` alone per CVE-2025-29927), opaque Google `sub` binding, automated leak assertions in Vitest & Playwright. |
