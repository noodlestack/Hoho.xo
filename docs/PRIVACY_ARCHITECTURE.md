# Privacy Architecture & Data Boundaries

## Local Browser State vs. Server Storage

| Data | Where Stored | Retention / Control |
| :--- | :--- | :--- |
| Theme, audio playback preference, studio draft UI state | Local browser storage / memory | Controlled by user; audio cues are self-hosted |
| Tree config (`displayName`, `prompt`, `theme`, `mutedWords`) | Upstash Redis KV / local JSON store | Deleted immediately via `DELETE /api/trees/{handle}` |
| Letters / ornaments | Upstash Redis KV / local JSON store | Supports `expiresInHours`, `oneTimeReveal` (burned on first reveal), soft delete, and hard delete |
| Owner authentication | Salted `scrypt` password hash + `HttpOnly` cookie | Session cleared via `/api/auth/logout` |
| Google OAuth recovery | Irreversible `HMAC-SHA256` digest of Google `sub` | Never stores email, name, or photo; unlinkable via `DELETE /api/trees/{handle}/oauth` |
| Rate-limiting & audit events | Salted `HMAC-SHA256` IP hash (windowed) / event-type + ID audit | Audit log omits raw IPs and message bodies |

## Scope & Honest Anonymity Caveat

Visitors do not sign in and public endpoints omit message bodies and read timestamps. However, standard HTTP transport metadata (such as TLS/CDN edge logs at the hosting provider) exists during any web request; therefore, Hoho.xo avoids claiming absolute cryptographic anonymity against network-level observers.

## QR Payload Contents

QR codes encode only the compact share URL (`<= 512` bytes) with ECC-M or high-contrast ECC-H (`border=4`). No personal data or message content is embedded in QR payloads.
