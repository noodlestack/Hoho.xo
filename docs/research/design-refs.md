# Design References — Dark, Editorial & Tactile Craftsmanship

Date accessed: **2026-12-02**  
Viewport captured: **`1440×900`** (Desktop Chromium, native dark mode)  
Screenshots directory: [`docs/research/img/`](./img/)

---

## Summary Matrix

| #   | Reference           | URL                                   | Primary Ink / Elevated Surface    | Hairline Border               | Accent                     | Type Pairing (Display / Body / Mono)               | Screenshot                                             |
| :-- | :------------------ | :------------------------------------ | :-------------------------------- | :---------------------------- | :------------------------- | :------------------------------------------------- | :----------------------------------------------------- |
| 1   | **Linear**          | https://linear.app/                   | `#08090A` / `#101114`             | `rgba(255,255,255,0.08)`      | `#E6E6E6` pill / `#F7F8F8` | Inter Display / Inter / JetBrains Mono             | [`img/01-linear.png`](./img/01-linear.png)             |
| 2   | **Raycast**         | https://www.raycast.com/              | `#07080A` / `rgba(18,19,22,0.85)` | `rgba(255,255,255,0.09)`      | `#E12D39` dithered red     | Inter / Inter / JetBrains Mono                     | [`img/02-raycast.png`](./img/02-raycast.png)           |
| 3   | **Resend**          | https://resend.com/                   | `#000000` / `#0D0D0F`             | `rgba(255,255,255,0.08)`      | Warm ivory sheen `#F0F0E4` | Domaine Display / Inter / JetBrains Mono           | [`img/03-resend.png`](./img/03-resend.png)             |
| 4   | **Rauno Craft**     | https://rauno.me/craft                | `#000000` / `#1C1C1C`             | `hsla(0,0%,100%,0.10)`        | `#F5E500` scrubber         | Custom Grotesk / Sans / JetBrains Mono             | [`img/04-rauno-craft.png`](./img/04-rauno-craft.png)   |
| 5   | **basement.studio** | https://basement.studio/              | `#000000` / `#0D0D0D`             | `rgba(255,255,255,0.14)`      | `#FF4D00` single orange    | Geist Sans / Flauta / Geist Mono                   | [`img/05-basement.png`](./img/05-basement.png)         |
| 6   | **Paco Coursey**    | https://paco.me/                      | `#1C1C1C` / `#222222`             | `rgba(255,255,255,0.28)` rule | Typographic hierarchy      | Inter + Newsreader Italic / Inter / JetBrains Mono | [`img/06-paco.png`](./img/06-paco.png)                 |
| 7   | **Vercel Geist**    | https://vercel.com/geist/introduction | `#000000` / `#0A0A0A`             | `rgba(255,255,255,0.10)`      | `#EDEDED` monochrome       | Geist Sans / Geist Sans / Geist Mono               | [`img/07-geist.png`](./img/07-geist.png)               |
| 8   | **Cursor**          | https://cursor.com/                   | `#0C0B09` / `#191815`             | `rgba(255,255,255,0.10)`      | `#EDECEC` warm bone        | Cursor Gothic / Sans / Mono                        | [`img/08-cursor.png`](./img/08-cursor.png)             |
| 9   | **Turso**           | https://turso.tech/                   | `#0D1117` / `#131820`             | `rgba(255,255,255,0.07)`      | `#4FF8D2` single mint      | Plus Jakarta / Inter-class / JetBrains Mono        | [`img/09-turso.png`](./img/09-turso.png)               |
| 10  | **Stripe Press**    | https://stripe.press/                 | `#000000` / `#0B0B0B`             | `rgba(255,255,255,0.22)`      | `#F2F2F2` & foil gold      | Editorial Serif / Sans / Space Mono-class          | [`img/10-stripe-press.png`](./img/10-stripe-press.png) |

---

## Reference-by-Reference Token Extraction

### 1. Linear (`https://linear.app/`)

- **Type Pairing & Scale**: `Inter Display` (`56–64px`, `1.0`–`1.06` leading, `-0.03em` tracking) + `Inter` (`16px / 24px` body, `13px` UI controls) + `JetBrains Mono` (`12px` metadata/captions like `Fig 0.1`).
- **Spacing & Radii**: `72px` header rhythm, `8px` grid cadence, `9999px` primary pill CTA (`32px–36px` compact desktop height, `44px` mobile), `12px` outer surface / `8px` nested control radii.
- **Colour Tokens**: Background `#08090A`, elevated panel `#101114`, active surface `#16181D`, hairline `rgba(255, 255, 255, 0.08)`, primary ink `#F7F8F8`, secondary `#8A8F98`.
- **Motion & Craft**: `200ms` micro-transitions and `500ms cubic-bezier(0.32, 0.72, 0, 1)` sheet/panel deceleration. Specular 1px top-edge highlight (`inset 0 1px 0 rgba(255,255,255,0.08)`) separates layered dark panels without heavy blur or neon glow.

### 2. Raycast (`https://www.raycast.com/`)

- **Type Pairing & Scale**: Geometric sans (`60px / 64px` H1, `-0.03em` tracking) + `18px / 26px` subtitle + `12px` `JetBrains Mono` technical sub-labels.
- **Spacing & Radii**: Floating top nav bar inset `16px` with `14px` radius; `8px` crisp button radius.
- **Colour Tokens**: Background `#07080A`, floating bar `rgba(18, 19, 22, 0.82)`, border `rgba(255, 255, 255, 0.09)`, text `#FFFFFF` / `#8E9299`, restrained crimson accent `#E12D39`.
- **Motion & Craft**: Uses analog halftone/dithered grain texture on diagonal light rays rather than smooth synthetic CSS radial blurs, giving dark space physical texture.

### 3. Resend (`https://resend.com/`)

- **Type Pairing & Scale**: High-contrast editorial serif (`Domaine Display`, `64px–96px`, `1.0` line-height, `-0.01em` tracking) paired with clean `Inter` (`18px / 27px`) and `JetBrains Mono` (`14px`).
- **Spacing & Radii**: Asymmetric editorial hero column (`max-width: 30rem`) beside an interactive 3D dark object; `48px` tall primary CTA with `16px` radius.
- **Colour Tokens**: Pitch ink `#000000`, subtle warm-ivory surface wash `linear-gradient(104deg, rgba(253,253,253,0.05) 5%, rgba(240,240,228,0.10) 100%)`, muted zinc `#A1A1AA`.
- **Motion & Craft**: `200ms ease-in-out` interactive transitions and a tactile micro-noise texture overlay on interactive surfaces—directly inspiring Hoho.xo's **Editorial Display Serif + Crisp Sans + Monospace + 3.5% Film Grain** combination.

### 4. Rauno Freiberg — Craft (`https://rauno.me/craft`)

- **Type Pairing & Scale**: Grotesk body (`14–16px / 20–24px`), `JetBrains Mono` (`12–13px` tabular metrics), and occasional `Georgia` serif accents.
- **Spacing & Radii**: Strict `8px` spatial scale (`8, 16, 24, 32, 48, 64`), `4px` inner frame padding around dark canvases (`12px` outer radius, `8px` inner radius).
- **Colour Tokens**: `#000000` canvas, `#1C1C1C` card, `#232323` hover, `hsla(0, 0%, 100%, 0.10)` inset hairline border, `#EDEDED` primary text, `#A0A0A0` secondary, single `#F5E500` warm yellow indicator.
- **Motion & Craft**: `cubic-bezier(0.2, 0.8, 0.2, 1)` snappy spring-like curve; `1px` inner border pseudo-elements prevent dark canvases from bleeding muddily into dark cards.

### 5. basement.studio (`https://basement.studio/`)

- **Type Pairing & Scale**: `Geist Sans` (`87px / 78px` tight display, `16px` body) + `Geist Mono` with `font-variant-numeric: tabular-nums` for live counters `(26)` / `(30)`.
- **Spacing & Radii**: Full-bleed interactive 3D stage framed by `16px` architectural margins and a compact `9999px` mode-switcher pill (`HUMAN / MACHINE`) anchored cleanly at the bottom edge.
- **Colour Tokens**: `#000000` stage, `rgba(15, 15, 15, 0.90)` floating control dock, `rgba(255, 255, 255, 0.14)` hairline, `#FFFFFF` / `#888888` text, single `#FF4D00` accent.
- **Motion & Craft**: Demonstrates how an interactive 3D hero stage coexists with ultra-restrained chrome: the 3D scene owns the viewport while UI pills stay compact, high-contrast, and out of the way.

### 6. Paco Coursey (`https://paco.me/`)

- **Type Pairing & Scale**: `Inter` (`16px / 28px`) paired with inline italic `Newsreader` serif (`"Crafting interfaces."`) + `JetBrains Mono` timestamps.
- **Spacing & Radii**: `640px` reading measure, generous vertical rhythm (`32px–48px` section breaks), `0px` box clutter (divider rules instead of nested cards-inside-cards).
- **Colour Tokens**: Warm charcoal `#1C1C1C`, `#EDEDED` primary ink, `#8E8E8E` muted ink, `rgba(255, 255, 255, 0.28)` hairline rules.
- **Motion & Craft**: Proves that removing unnecessary card borders ("glass card on glass card" anti-pattern) and using horizontal hairlines + italic serif voice immediately elevates perceived quality.

### 7. Vercel Geist (`https://vercel.com/geist/introduction`)

- **Type Pairing & Scale**: `Geist Sans` (`40px / 48px` heading, `20px / 30px` lead, `13–14px` controls) + `Geist Mono` (`13px` copyable CLI pills).
- **Spacing & Radii**: Exposed `1px` structural grid (`24px` cell padding) with `6px–8px` crisp inner button/input radii.
- **Colour Tokens**: `#000000` canvas, `#0A0A0A` surface, `rgba(255, 255, 255, 0.10)` structural grid lines, `#EDEDED` primary, `#A1A1A1` secondary.
- **Motion & Craft**: Copyable link/command bars (`hoho-xo.vercel.app/t/handle`) feel best as crisp monospace tactile strips with immediate icon-morph confirmation rather than bloated form groups.

### 8. Cursor (`https://cursor.com/`)

- **Type Pairing & Scale**: Clean grotesk (`36px` restrained heading, `16px / 24px` body, `14px` pill actions) + crisp monospace.
- **Spacing & Radii**: Warm obsidian negative space, `9999px` primary/secondary action pills, `12px` dialog/sheet corners.
- **Colour Tokens**: Warm off-black `#0C0B09` (instead of cold blue-black), elevated `#191815`, border `rgba(255, 255, 255, 0.10)`, warm bone text `#EDECEC`, muted `#9A9893`.
- **Motion & Craft**: Warm undertones in both dark surfaces and off-white ink (`#F6F2E9` / `#EDECEC`) pair far more naturally with amber/gold holiday light than cold `#FFFFFF` on `#0000FF`-tinted slate.

### 9. Turso (`https://turso.tech/`)

- **Type Pairing & Scale**: `Plus Jakarta Sans` / geometric sans (`60px / 60px` tight display, `18px / 32px` copy) + `JetBrains Mono` (`14px` tabbed code view).
- **Spacing & Radii**: Structural `1px` grid framing (`rgba(255, 255, 255, 0.07)`), `12px` panel radius with active top-border indicator on tabs.
- **Colour Tokens**: Deep bunker `#0D1117`, surface `#131820`, text `#FFFFFF` / `rgba(255, 255, 255, 0.58)`, single disciplined accent.
- **Motion & Craft**: Active tab state uses a clean sliding/top-edge indicator rather than heavy filled gradient pills.

### 10. Stripe Press (`https://stripe.press/`)

- **Type Pairing & Scale**: Editorial display serif (`48–56px` titles) + clean sans body + tracked uppercase monospace micro-labels (`11px`, `+0.08em` letter-spacing, bracketed `[ + ]` affordances).
- **Spacing & Radii**: `24px` page frame, full-width `1px` archival rules (`rgba(255, 255, 255, 0.22)`), physical paper/book proportions for note reading.
- **Colour Tokens**: Night ink `#000000` / `#0B0B0B`, warm ivory `#F2F2F2`, muted `#8C8C8C`, gold-foil accent highlights.
- **Motion & Craft**: Directly informs Hoho.xo's **unwrapped holiday note / letter card**: tactile paper-on-obsidian contrast, editorial serif heading, tracked monospace metadata (`ORNAMENT #04 · ANONYMOUS`), and zero cheesy clip-art.

---

## Synthesised Token Direction for Hoho.xo (`docs/design-system.md`)

1. **Palette Discipline**:
   - Canvas ink: `#0B0D12` (`--bg`), elevated studio sheet: `#11141C` (`--bg-raised`), interactive control surface: `#171B26` (`--bg-surface`).
   - Warm ivory primary ink: `#F6F2E9` (`--text`, contrast `16.8:1` on `#0B0D12`), secondary muted warm grey: `#A5ABB8` (`--text-dim`, contrast `7.9:1` on `#0B0D12`, exceeding WCAG AA `4.5:1`).
   - Single brand accent: warm holiday amber-gold `#F5C451` (`--accent`, contrast `11.6:1` on `#0B0D12`, dark `#0B0D12` ink on filled `#F5C451` primary CTAs).
   - Hairline borders: `rgba(246, 242, 233, 0.09)` default, `rgba(246, 242, 233, 0.16)` strong/hover, plus `inset 0 1px 0 rgba(255, 255, 255, 0.06)` top specular edge—**never** nested glass-card-on-glass-card stacks.
   - Subtle SVG fractal-noise film grain at **`3.5%` opacity** (`pointer-events: none`) across the app backdrop.
2. **Typography System (Google Fonts OFL via `next/font/google`)**:
   - **Display Serif (`--font-display`)**: `Instrument Serif` (normal + italic) for hero prompts, unwrapped note titles, and editorial headings (`clamp(1.75rem, 3vw, 2.5rem)`, line-height `1.06`, tracking `-0.015em`).
   - **UI Sans (`--font-sans`)**: `Figtree` (`400, 500, 600, 700`) for crisp mobile-first body copy, inputs, and buttons (`0.9375rem` / `15px` UI, `1rem` / `16px` mobile inputs to prevent iOS Safari auto-zoom).
   - **Monospace (`--font-mono`)**: `JetBrains Mono` (`400, 600`) with `font-variant-numeric: tabular-nums` for the ASCII glyph atlas, `@handle` URLs, character counters (`0/500`), ornament sequence badges (`#12`), and uppercase tracked micro-labels (`0.6875rem` / `11px`, `+0.07em`).
   - **Optional Note Script (`--font-handwriting`)**: `Caveat` (`500, 600`) strictly opt-in inside the unwrapped note reader & Story card toggle.
3. **Motion Curves**:
   - Micro-hover / press: `150ms cubic-bezier(0.2, 0.8, 0.2, 1)`
   - Sheet / drawer deceleration (Linear/Vaul curve): `420ms cubic-bezier(0.32, 0.72, 0, 1)`
   - Tree entrance & radial QR morph: `≤ 1.15s` GSAP `power3.inOut` / `back.out(1.7)` (`120ms` opacity-only fade when `prefers-reduced-motion: reduce`).
