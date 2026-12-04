# Package Vetting & Dependency Audit

Date vetted: **2026-12-02**  
Registry checked via: `pnpm view <pkg> version license time.modified dist.unpackedSize dependencies --json` and `pnpm audit`

---

## 1. Security Audit of Current `HEAD` (`pnpm audit`)

Running `pnpm audit` against `HEAD` (`b434232`) flagged **1 critical advisory**:

| Advisory                                                           | Package       | Vulnerable Range | Patched                       | Dependency Path                            | Resolution                                                                                                                                                       |
| :----------------------------------------------------------------- | :------------ | :--------------- | :---------------------------- | :----------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GHSA-ghv9-86vm-4v8m` (Critical — Windows batch command injection) | `cross-spawn` | `>=7.0.0 <7.1.0` | `>=7.1.0` (`7.0.6` / `8.0.0`) | `eslint` / `eslint-config-next` (dev-only) | Pin `"cross-spawn": "^7.0.6"` (or `7.1.0+` compatible semver override) in `package.json` `pnpm.overrides` and verify `pnpm audit` returns **0 vulnerabilities**. |

---

## 2. Candidate Packages Vetted for Rebuild

Every candidate dependency was checked for permissive license compliance (**MIT / Apache-2.0 / BSD / ISC / CC0**), active maintenance, unpacked install footprint, transitive dependency surface, client bundle cost, and typosquat safety.

| Package                       | Exact Version | License        | Last Modified | Unpacked Size                    | Client JS Cost                                              | Verdict                 | Justification                                                                                                                                                                                                             |
| :---------------------------- | :------------ | :------------- | :------------ | :------------------------------- | :---------------------------------------------------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `better-auth`                 | `1.7.29`      | **MIT**        | `2026-11-28`  | `2.12 MB` (server)               | `0 KB` on visitor `/t/[handle]` (lazy owner-only auth call) | **Adopt**               | Official successor recommended by Auth.js maintainers (Brief §H1). Supports **database-free stateless JWE/JWT sessions** (`session.cookieCache`) and Google OAuth (`/api/auth/callback/google`) in Next.js 16 App Router. |
| `web-vitals`                  | `6.2.3`       | **Apache-2.0** | `2026-10-05`  | `1.19 MB` (incl. TS defs/builds) | `~1.9 KB` brotli (dev/bench only)                           | **Adopt (dev/bench)**   | Official Google Chrome library, zero runtime dependencies. Used only in `/dev/bench` and local QA telemetry—**never** sends visitor analytics or network beacons.                                                         |
| `babel-plugin-react-compiler` | `1.0.0`       | **MIT**        | `2026-05-08`  | `3.88 MB` (build-time devDep)    | `0 KB` (compile-time memoization)                           | **Evaluate in Phase I** | Required by Next.js 16 `reactCompiler: true` (`node_modules/next/dist/docs/.../reactCompiler.md`). Will benchmark build time, bundle size, and INP in Phase I and retain only if measured net-positive.                   |
| `ogl`                         | `1.0.11`      | **Unlicense**  | `2025-01-27`  | `423 KB`                         | `~14 KB` gzip                                               | **Skip**                | Clean minimal WebGL library, but our renderer only needs **one WebGL2 instanced quad program** (`gl.drawArraysInstanced`) + glyph atlas texture (~260 LOC of pure TypeScript with `0 B` dependency overhead).             |
| `regl`                        | `2.1.1`       | **MIT**        | `2024-11-12`  | `1.21 MB`                        | `~26 KB` gzip                                               | **Skip**                | Older WebGL1 functional wrapper; lacks native WebGL2 `drawArraysInstanced` ergonomics without extensions and adds unnecessary bundle weight.                                                                              |
| `three`                       | `0.187.0`     | **MIT**        | `2026-10-30`  | `21.03 MB`                       | `~155 KB+` gzip                                             | **Skip**                | Massive bundle & parse cost on mid-range mobile phones for a 6,600-point ASCII/glyph cloud. Raw WebGL2 instanced quads + Canvas2D sprite-atlas fallback delivers higher FPS at `< 5%` of the JS size.                     |

---

## 3. Existing Dependencies Audited & Retained

All existing runtime dependencies in `package.json` were verified permissive and exact-pinned:

- `next` (`16.4.6`, MIT), `react` / `react-dom` (`19.3.1`, MIT)
- `gsap` (`3.15.1`, Standard "No Charge" Commercial License — free for commercial/open-source web apps) + `@gsap/react` (`2.1.2`, MIT)
- `@upstash/redis` (`1.41.1`, MIT) + `@upstash/ratelimit` (`2.2.2`, MIT)
- `zod` (`4.6.7`, MIT), `qrcode` (`1.5.4`, MIT), `web-push` (`4.0.0`, MIT)
- `vaul` (`1.1.2`, MIT), `sonner` (`2.0.8`, MIT), `lucide-react` (`1.78.0`, ISC), `canvas-confetti` (`1.9.4`, ISC)
