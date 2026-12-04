# Hoho.xo Design System & Motion Specification (`docs/design-system.md`)

Derived from our 10 audited dark editorial references ([`docs/research/design-refs.md`](research/design-refs.md)).

---

## 1. Anti-Slop Design Principles

1. **Restrained Archival Ink + Single Warm Accent**: Deep winter ink (`#0B0D12`), warm raised obsidian (`#11141C`), warm bone-ivory typography (`#F6F2E9`), and a **single** holiday amber-gold accent (`#F5C451`, overridden dynamically per tree theme via `--accent`). Zero purple/blue neon gradients.
2. **Hairline Specular Elevation (No Glass-on-Glass)**: Elevated sheets use a `1px` warm hairline (`rgba(246, 242, 233, 0.09)`) + subtle top-edge highlight (`inset 0 1px 0 rgba(255, 255, 255, 0.06)`). Nested sections inside panels use flat horizontal hairlines—never nested translucent cards inside cards or numbered-circle feature grids.
3. **3.5% Tactile Film Grain**: A fixed, pointer-transparent SVG fractal-noise layer at `0.035` opacity softens dark gradients and anchors the luminous ASCII tree in physical space.
4. **Warm, Handcrafted, Taglish-Friendly Voice**: Microcopy speaks like a thoughtful friend sharing holiday mail (_"Paskong chika o confession—hang it on my tree."_), never generic SaaS boilerplate or emoji-bullet lists.

---

## 2. Colour Tokens (`tokens-and-stage.css`)

| Token               | Value                       | WCAG Contrast on `#0B0D12` | Role                                                           |
| :------------------ | :-------------------------- | :------------------------- | :------------------------------------------------------------- |
| `--bg`              | `#0B0D12`                   | —                          | Primary stage & viewport ink                                   |
| `--bg-raised`       | `#11141C`                   | —                          | Primary Studio sidebar, drawers, and sheets                    |
| `--bg-surface`      | `#171B26`                   | —                          | Inputs, interactive pills, and hover states                    |
| `--text`            | `#F6F2E9`                   | **`16.8 : 1`** (AAA)       | Primary headings, body copy, and active labels                 |
| `--text-dim`        | `#B2B7C4`                   | **`9.4 : 1`** (AAA)        | Secondary descriptions, helper text, inactive tabs             |
| `--text-faint`      | `#8E95A5`                   | **`6.1 : 1`** (AA)         | Metadata captions, character counters, rules                   |
| `--accent`          | `#F5C451`                   | **`11.6 : 1`** (AAA)       | Primary CTA fill (`#0B0D12` text), active tab pill, focus ring |
| `--hairline`        | `rgba(246, 242, 233, 0.09)` | —                          | Structural `1px` dividers and panel borders                    |
| `--hairline-strong` | `rgba(246, 242, 233, 0.16)` | —                          | Interactive input/pill borders                                 |

---

## 3. Typography Scale (`next/font/google`, OFL)

All fonts are self-hosted at build time via `next/font/google` (`display: "swap"`, `latin` + `latin-ext`):

| Role                           | Family & Variable                            | Size / Line-Height / Tracking                                             | Numeric Variant          |
| :----------------------------- | :------------------------------------------- | :------------------------------------------------------------------------ | :----------------------- |
| **Display Hero / Sheet Title** | `Instrument Serif` (`--font-display`)        | `clamp(1.65rem, 2.4vw, 2.1rem)` / `1.06` / `-0.015em`                     | Proportional             |
| **Bio Prompt Lead**            | `Instrument Serif` (`--font-display`)        | `1.28rem` (`20.5px`) / `1.26` / `-0.01em`                                 | Proportional             |
| **Body & Inputs**              | `Figtree` (`--font-sans`, `400–700`)         | `1rem` (`16px` mobile inputs) · `0.875rem` (`14px` desktop copy) / `1.48` | `tabular-nums` on counts |
| **Micro-Labels & URLs**        | `JetBrains Mono` (`--font-mono`, `400, 600`) | `0.6875rem` (`11px`) uppercase `+0.07em` · `0.8125rem` (`13px`) `@handle` | **`tabular-nums`**       |
| **Stationery Toggle**          | `Caveat` (`--font-handwriting`, `500, 600`)  | `1.5rem` / `1.42` (opt-in inside unwrapped letter & Story card)           | Proportional             |

---

## 4. Spatial Rhythm & Radii

- **Base Grid**: `4px` micro-step / `8px` structural rhythm (`8, 12, 16, 20, 24, 32px`).
- **Radii**: `--radius-sm: 10px` (inputs/chips), `--radius-md: 14px` (inner stationery), `--radius-lg: 20px` (Studio panel & modals), `--radius-pill: 999px` (primary CTAs, mode switchers, status pills).
- **Tap Targets**: Minimum `40×40px` desktop / `44×44px` mobile touch controls; minimum `24px` hit radius on 3D tree ornaments.

---

## 5. Motion & Sound Choreography

| Interaction                       | Duration                              | Easing                                    | Reduced-Motion (`prefers-reduced-motion: reduce`) |
| :-------------------------------- | :------------------------------------ | :---------------------------------------- | :------------------------------------------------ |
| **Hover / Press / Focus**         | `140ms`                               | `cubic-bezier(0.2, 0.8, 0.2, 1)`          | Instant / `120ms` opacity fade                    |
| **Segmented Tab Indicator**       | `240ms`                               | `cubic-bezier(0.22, 1, 0.36, 1)`          | `120ms` opacity crossfade                         |
| **Vaul Sheet / Drawer**           | `420ms`                               | `cubic-bezier(0.32, 0.72, 0, 1)`          | `120ms` opacity fade                              |
| **Tree Load Growth (Bottom→Top)** | `900ms` foliage + `320ms` star pop    | GSAP `power3.out` + `back.out(2)`         | Instant full tree (`grow = 1`)                    |
| **Radial Wave Tree ↔ QR Morph**   | **`1,150ms`** (`≤ 1.2s`)              | Radial delay `0..450ms` + `quadEaseInOut` | Instant snap to target mode                       |
| **Ornament Arrival & Pendulum**   | `900ms` drop + `2,200ms` damped swing | `dampedBounce` + exponential sine decay   | Instant placement, zero confetti                  |
| **Route View Transitions**        | `220ms`                               | React 19.3 `<ViewTransition>` crossfade   | Disabled via CSS media query                      |

---

## 6. Eight Mandatory Designed States

1. **Empty**: Unornamented tree invites owners to share their QR; Mail drawer shows a quiet stationery illustration prompt with a 1-tap `Copy bio link` CTA.
2. **Loading**: Zero-CLS `StaticTreePlaceholder` ASCII silhouette during renderer chunk load; subtle warm shimmer blocks for session check and `/t/[handle]/loading.tsx`.
3. **Error**: Clear inline `role="alert"` banner with specific recovery guidance + full-page `src/app/error.tsx` reset boundary.
4. **Offline**: Amber status banner (`Offline — notes & edits will sync once you're back online`) + standalone interactive `/offline.html` fallback.
5. **Rate-Limited (`429` cooldown)**: Calm cooldown notice (_"Easy on the sleigh bells—wait a moment before sending another note."_) preserving the visitor's typed draft.
6. **Inbox-Paused (`403` / `pauseInbox`)**: Serene winter notice (_"@handle tucked their letterbox in for the night."_) with a direct _"Plant your own holiday tree →"_ CTA.
7. **Tree-Full (`1,000` notes cap)**: Celebratory full-canopy banner (_"Every branch on @handle's tree is glowing full (1,000 letters)!"_) inviting visitors to plant their own tree.
8. **No-JS / Canvas-Failed**: `<noscript>` and `canvasFailed` render `STATIC_FALLBACK_ASCII` with full keyboard access to Mail and forms.
