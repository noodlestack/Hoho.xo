# Hoho.xo — Phase E Three-Pass Anti-Slop Critique

Recorded during the Phase E rebuild (`rebuild/phase-e-ui`) across `1440×900` desktop and `390×844` (`2×` DPR) mobile viewports.

## Pass 1 — Hierarchy & Spacing

- **Finding 1 (Desktop `1440×900` right-rail overflow & three-card explainer):** Earlier onboarding variants pushed `.panel-footer` below the `900px` fold or relied on boxed 3-card step grids.
  - **Fix:** Replaced the step box grid with a single hairline-separated monospace index (`01 CLAIM @HANDLE · 02 SHARE QR · 03 UNFOLD LETTERS`) and tightened vertical rhythm. Measured `.panel-footer` bounding box at `1440×900`: `y = 787.7px`, `height = 77.3px` (`bottom = 865px < 900px`, zero vertical clip).
  - **Sub-pass fix:** Prevented `LETTERS` from wrapping onto an orphan second line by refining the mono step caption to fit cleanly on one row.
- **Finding 2 (Decorative emoji-in-pill clutter):** Removed emoji bullets from Taglish/English visitor prompts and replaced the `🎄` emoji inside `.countdown-pill` with a stroke-matched Lucide `<TreePine />` vector glyph.
- **Finding 3 (Mobile `390×844` Vaul sheet snap regression):** `.sheet-panel { max-height: min(640px, 78dvh) }` capped `.visitor-mobile-sheet` below its `0.84` snap target (`709px`), preventing Vaul from registering `activeSnapPoint = 0.84` when tapping **Full**.
  - **Fix:** Scoped `.sheet-panel:not(.visitor-mobile-sheet)` in `src/app/styles/responsive-and-support.css`. Verified `aria-pressed="true"` on **Full** at `390×844` while keeping **Half** (`0.56`) showing 60%+ of the live WebGL2 tree above a backdrop-free composer.

## Pass 2 — Typography & Colour

- **Finding 1 (Contrast on dark glass):** Elevated `--text-dim` to `#B2B7C4` (`9.4:1` contrast against `#06080D`, exceeding WCAG AA `4.5:1` across helper labels, timestamps, and counters).
- **Finding 2 (Muddy disabled gold CTA):** `.primary-btn:disabled` previously applied `opacity: 0.42; filter: grayscale(0.35)` over `#F5C95C` gold, producing a muddy olive-brown `#6E5F36` fill with dark text.
  - **Fix:** Replaced disabled button styling in `src/app/styles/buttons-and-forms.css` with an intentional archival-dark surface (`rgba(255, 255, 255, 0.07)`, `1px solid var(--line-strong)`, `#B2B7C4` text, zero box-shadow).
- **Finding 3 (Editorial display + mono discipline):** Kept **Instrument Serif** strictly for hero/prompt display headlines, **Plus Jakarta Sans** for UI controls and letters, and **JetBrains Mono** for `@handles`, URLs, step indices, and tree glyphs.

## Pass 3 — Motion & Edge States

- **Returning owner vs first-time visitor:** `/` defaults cleanly to **Create My Tree** even when `localStorage` remembers a previous handle, surfacing a quiet `"Returning to @handle? Log in →"` shortcut instead of trapping shared browsers on the login tab.
- **Atomic status dot & Instagram handle:** Grouped the status dot and label inside an inline `nowrap` unit (`· ● Accepting letters`) alongside an optional plain-text `IG @handle ↗` link (zero broken Meta OAuth).
- **1,000-ornament cap & friendly 429 cooldown:** Added explicit `"This tree is full of ornaments (1,000 hung)..."` state when `visibleCount >= 1000` and human-friendly rate-limit copy (`"Easy there — wait Xs before hanging another ornament."`).
- **No-JS fallback:** Added a semantic `<noscript>` ASCII conifer card in `src/app/layout.tsx`.

## Verified Viewport Captures

- `rebuild-e-1440-onboarding.png` — Desktop `1440×900` onboarding (`Create My Tree` + footer visible above fold)
- `rebuild-e-1440-studio.png` — Desktop `1440×900` authenticated Creator Studio (`Share` tab + WebGL2 tree)
- `rebuild-e-390-visitor-half.png` — Mobile `390×844` visitor `/t/[handle]` at `Half` snap (tree + composer + starters + ornaments visible)
- `rebuild-e-390-visitor-full.png` — Mobile `390×844` visitor `/t/[handle]` at `Full` snap (`aria-pressed="true"`)
