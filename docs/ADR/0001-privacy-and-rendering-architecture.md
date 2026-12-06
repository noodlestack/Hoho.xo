# ADR 0001: Privacy Boundaries, One-Time Reveal, and Deterministic Rendering

## Context
Holiday letter apps handle personal notes, QR sharing, and heavy canvas/WebGL animations on mixed-power devices.

## Decision
1. Enforce server-side body redaction for public tree previews, Christmas-locked trees, and `oneTimeReveal` notes (burning stored plaintext upon first owner reveal), while recording only metadata-only audit events.
2. Enforce input sanitization (XSS, dangerous URIs, BiDi, Zalgo) and 512-byte QR payload limits.
3. Pause canvas animation when `document.hidden` is true, respect live `prefers-reduced-motion` changes, support deterministic `?seed=` scene generation, and pause audio + validate frame counts during exports.
