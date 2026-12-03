# Audio Asset Licenses

All runtime audio in `Hoho.xo` is 100% self-hosted (`default-src 'self'`; zero external audio streams) and covered by **CC0 1.0 Universal** or **Public Domain**:

## 1. Self-Hosted UI Sound Cues (`public/audio/*.wav`)

Generated deterministically in-repo by `scripts/generate-cc0-sfx.mjs` (`16-bit` PCM mono @ `16 kHz`, `< 25 KB` each) and released under **Creative Commons Zero v1.0 Universal (CC0 1.0)**:

- `public/audio/drop.wav` (`15.0 KB`) — Warm `C6 → E6 → G6 → C7` celesta bloom + brass hook transient on ornament hang
- `public/audio/open.wav` (`13.2 KB`) — Filtered parchment brush + `D5 → A5 → F#6` chord on letter unwrap
- `public/audio/qr.wav` (`10.0 KB`) — Crisp tactile `G5 → D6 → G6` harmonic lock on Tree ↔ QR morph

## 2. Holiday Soundtrack (`src/features/audio/carol-catalog.ts`)

All 10 carol melodies (_Jingle Bells_ 1857, _Carol of the Bells_ 1916, _Silent Night_ 1818, _We Wish You a Merry Christmas_ trad., _Deck the Halls_ 1862, _Dance of the Sugar Plum Fairy_ 1892, _O Holy Night_ 1847, _Joy to the World_ 1839, _Hark! The Herald Angels Sing_ 1840, _O Christmas Tree_ 1824) are **Public Domain** compositions synthesized live via Web Audio (`Warm Carillon` and `Celesta Music Box` engines).
