# Third-Party Licenses & Attributions (`THIRD_PARTY.md`)

Hoho.xo strictly enforces a permissive-only license policy (**MIT, Apache-2.0, BSD, ISC, CC0, SIL OFL 1.1**). Zero GPL/AGPL/LGPL, non-commercial, or unlicensed code or media assets are included in this repository.

---

## 1. Typography (Self-Hosted via `next/font/google`)

| Asset                | Designer / Foundry           | Source                                             | License                   | Usage                                                              |
| :------------------- | :--------------------------- | :------------------------------------------------- | :------------------------ | :----------------------------------------------------------------- |
| **Instrument Serif** | Rodrigo Fuenzalida           | https://fonts.google.com/specimen/Instrument+Serif | SIL Open Font License 1.1 | Display wordmark, hero prompts, unwrapped letter headings          |
| **Figtree**          | Erik Kennedy                 | https://fonts.google.com/specimen/Figtree          | SIL Open Font License 1.1 | Primary UI sans-serif body, buttons, sheets, and forms             |
| **JetBrains Mono**   | JetBrains / Philipp Nurullin | https://fonts.google.com/specimen/JetBrains+Mono   | SIL Open Font License 1.1 | ASCII tree glyph atlas, `@handle` links, tabular counters          |
| **Caveat**           | Impallari Type               | https://fonts.google.com/specimen/Caveat           | SIL Open Font License 1.1 | Optional handwriting style toggle on unwrapped notes & Story cards |

---

## 2. Audio Assets (`public/audio/`)

All runtime audio is 100% self-hosted (`default-src 'self'`) or synthesized client-side via the Web Audio API:

| File                                            | Origin                                                                                                                                                                                                                                                                                                                                       | License                                          | Usage                                                        |
| :---------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------- | :----------------------------------------------------------- |
| `public/audio/drop.wav`                         | Synthesized procedurally in-repo (`scripts/generate-cc0-sfx.mjs`)                                                                                                                                                                                                                                                                            | **CC0 1.0 Universal** (Public Domain Dedication) | Warm celesta bell chime when hanging an ornament             |
| `public/audio/open.wav`                         | Synthesized procedurally in-repo (`scripts/generate-cc0-sfx.mjs`)                                                                                                                                                                                                                                                                            | **CC0 1.0 Universal** (Public Domain Dedication) | Soft parchment/chime cue when unwrapping a note              |
| `public/audio/qr.wav`                           | Synthesized procedurally in-repo (`scripts/generate-cc0-sfx.mjs`)                                                                                                                                                                                                                                                                            | **CC0 1.0 Universal** (Public Domain Dedication) | Subtle crystalline harmonic click on Tree ↔ QR morph         |
| Built-in Carol Melodies (`src/features/audio/`) | Traditional 18th/19th-century public-domain carol scores (_Jingle Bells_ 1857, _Silent Night_ 1818, _Deck the Halls_ 1862, _Joy to the World_ 1719, _O Christmas Tree_ 1824, _We Wish You a Merry Christmas_ trad., _Auld Lang Syne_ 1788, _The First Noel_ 1823, _Hark! The Herald Angels Sing_ 1739, _God Rest Ye Merry, Gentlemen_ trad.) | **Public Domain**                                | Rendered live via Web Audio polyphonic music-box synthesizer |

---

## 3. Runtime & Build Software Packages

All npm dependencies in `package.json` were audited for permissive licensing (see [`docs/research/packages.md`](docs/research/packages.md)):

- **MIT**: `next`, `react`, `react-dom`, `better-auth`, `@gsap/react`, `@upstash/redis`, `@upstash/ratelimit`, `qrcode`, `web-push`, `vaul`, `sonner`, `zod`
- **ISC**: `lucide-react`, `canvas-confetti`
- **Apache-2.0**: `web-vitals`, `typescript`
- **Standard No-Charge Commercial License**: `gsap` (Webflow/GSAP free commercial license)

---

## 4. Research Inspirations (Zero Code Copied)

- `https://github.com/dwcminh/ascii-art` (Custom non-commercial license) — Inspected during Phase A research (`docs/research/sources.md` #1) and marked **`skip`** under our license gate; zero code, shaders, or artwork were copied or adapted.
- `https://github.com/humanbydefinition/textmode.js` (MIT) & `https://webgl2fundamentals.org` (BSD-3-Clause) — Architectural reference for standard WebGL2 `gl.drawArraysInstanced` glyph-atlas rendering; Hoho.xo's renderer in `src/features/tree/renderers/` is written from scratch in TypeScript.
