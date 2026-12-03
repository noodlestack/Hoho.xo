# Security Policy & Privacy Guarantees

Hoho.xo is built around strict anonymity for visitors and strong account isolation for tree owners.

## Reporting a Vulnerability

If you discover a security issue (XSS, CSRF bypass, session leak, rate-limit bypass, or privacy regression), please **do not open a public GitHub issue** with exploit details.

Instead, please contact **noodlestack** directly through GitHub private vulnerability reporting or email the maintainer listed on [github.com/noodlestack](https://github.com/noodlestack) with:

- A description of the vulnerability and affected route/module
- Minimal steps to reproduce
- Impact assessment

We aim to acknowledge reports within 48 hours and ship fixes promptly.

## Privacy & Anonymity Architecture

1. **Zero Visitor Sign-In & Zero Tracking**: Visitors never create accounts. Public `GET /api/trees/[handle]` and SSR `/t/[handle]` responses return only sanitized ornament coordinates and styles (`PublicOrnamentStub`)—never message text, read state, muted-word lists, or sender metadata.
2. **No Identity Hints**: No IP addresses, user-agent strings, referrers, or exact timestamps are ever displayed to tree owners, exposed in API payloads, or rendered onto Story card PNGs or videos.
3. **Salted Rate-Limit Hashing**: Rate limits compute an HMAC-SHA256 digest of the client IP using `HOHO_IP_SALT` (`src/lib/rate-limit.ts`) with trusted proxy resolution (`HOHO_TRUSTED_PROXY`), never raw IP storage, and fail closed (`503`) if Upstash KV is unreachable in production.
4. **Scrypt Password, Optional OAuth Subject Digest, & HttpOnly Session Isolation**: Tree owners authenticate with `@handle` + salted `crypto.scryptSync` password, or optionally link Google Sign-In via `better-auth` (stateless JWE cookie). OAuth bindings store **only** `{ provider, subjectHash: HMAC-SHA256(sub), linkedAt }`—never emails, names, or profile photos—and binding an existing handle requires proving current owner cookie possession first. Every Route Handler verifies sessions directly inside the handler (mitigating CVE-2025-29927) and enforces `Origin`/`Referer` same-origin checks (`assertSameOrigin`). Owners can **Disconnect Google** (`DELETE /api/trees/[handle]/oauth`) or permanently **Delete my tree and data** (`DELETE /api/trees/[handle]`) at any time.
5. **Generic Push Alerts**: Optional Web Push (`src/lib/push.ts`, `public/sw.js`) uses `web-push` with VAPID keys and `after()` coalescing (at most once per minute) and **never** includes letter content in push notification payloads.
6. **Strict CSP & Transport Security**: Runtime responses enforce `default-src 'self'`, `img-src 'self' data: blob:`, `media-src 'self' data: blob:`, `connect-src 'self'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, and `Strict-Transport-Security` with zero third-party runtime origins.
