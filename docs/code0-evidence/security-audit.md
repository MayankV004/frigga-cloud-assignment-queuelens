# QueueLens Security Audit — Activity 2

**Date:** 2026-12-17
**Tool Used:** Antigravity (stored under `docs/code0-evidence/` per assignment structure)
**Branch:** `code0-audit`

---

## Scope Reviewed

All authentication, session, CSRF/Origin, ownership, input validation, rate limiting, cryptography, logging, and internal metrics surfaces across `server/src/` and `client/src/`:

1. JWT authentication (`server/src/services/authService.js`, `server/src/middleware/authenticate.js`, `server/src/config/env.js`)
2. HttpOnly cookie security (`server/src/controllers/authController.js`)
3. CSRF and Origin validation (`server/src/middleware/requireSameOrigin.js`, `server/src/app.js`)
4. Authorization and ownership checks (`server/src/routes/jobRoutes.js`, `server/src/routes/dashboardRoutes.js`, `server/src/services/jobService.js`, `server/src/services/eventService.js`, `server/src/services/dashboardService.js`)
5. MongoDB injection prevention (`server/src/schemas/jobSchemas.js`, `server/src/schemas/handlerSchemas.js`, `server/src/schemas/authSchemas.js`, `server/src/services/jobService.js`)
6. Zod validation (`server/src/middleware/validate.js`, `server/src/middleware/errorHandler.js`)
7. Rate limiting (`server/src/middleware/rateLimiters.js`)
8. Password hashing (`server/src/services/authService.js`, `server/src/models/User.js`)
9. Sensitive logging (`server/src/utils/logger.js`, `server/src/app.js`)
10. Metrics endpoint authentication (`server/src/metrics/metricsServer.js`, `server/src/metrics/workerMetrics.js`)

---

## Security Findings & Severity Matrix

| ID | Severity | Area | Finding & Exact Location | Status |
|---|---|---|---|---|
| **SEC-01** | **Medium** | Sensitive Logging | `server/src/utils/logger.js:10-22` redacted `req.headers.cookie` and `*.jwt` / `*.token`, but did not redact `res.headers["set-cookie"]`, `*.lockToken`, `*.METRICS_AUTH_TOKEN`, or `*.MONGODB_URI`. Because `pinoHttp` (`server/src/app.js:35-42`) logs response headers when `NODE_ENV !== 'test'`, `Set-Cookie` session JWTs on `/api/auth/register` and `/api/auth/login` could appear in HTTP response logs. | **Fixed** — added `res.headers["set-cookie"]`, `*.lockToken`, `*.METRICS_AUTH_TOKEN`, and `*.MONGODB_URI` to `redact.paths`. |
| **SEC-02** | **Medium** | Rate Limiting | `server/src/middleware/rateLimiters.js:34-43` uses `express-rate-limit` with the default IP key generator for `jobCreateLimiter` (60 req/60s), even though `authenticate` runs beforehand (`server/src/routes/jobRoutes.js:20-24`). Users behind a shared corporate NAT share one IP bucket, and `TRUST_PROXY` defaults to `0` (`server/src/config/env.js:23`). | **Documented** — left IP-based rate limiter intact to preserve existing deployment/proxy behavior; requires `TRUST_PROXY` configuration behind reverse proxies. |
| **SEC-03** | **Low** | CSRF / Origin Defense-in-Depth | `server/src/middleware/requireSameOrigin.js:9-21` rejected mismatched `Origin` headers on unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) but did not inspect `Referer` when `Origin` was omitted. While `SameSite=Lax` and `express.json()` mitigate cross-site form posts, checking `Referer` origin when `Origin` is absent hardens defense-in-depth without breaking non-browser API clients. | **Fixed** + regression tested (`server/tests/integration/auth.test.js`). |
| **SEC-04** | **Low** | JWT Subject Validation | `server/src/services/authService.js:114-118` verified `typeof payload.sub === 'string'` before calling `User.findById(payload.sub)` outside the `try/catch`. A valid-signature token with a non-ObjectId `sub` would raise a Mongoose `CastError` (HTTP `500`) instead of `401 UNAUTHENTICATED`, and `findById` hydrated a full Mongoose document on every request. | **Fixed** — added `mongoose.Types.ObjectId.isValid(payload.sub)` guard and `.select('name email authVersion createdAt').lean()` + regression test. |
| **SEC-05** | **Low / Info** | Cookie `Secure` Flag & Proxy | `server/src/config/env.js:30` defaults `COOKIE_SECURE=false` even when `NODE_ENV=production` (documented in `README.md` for local HTTP production verification). HTTPS deployments must explicitly set `COOKIE_SECURE=true` and `TRUST_PROXY=1`. | **Verified / Documented** — preserved local HTTP testing compatibility. |
| **SEC-06** | **Info** | Password 72-Byte Limit | `server/src/schemas/authSchemas.js:30,44` enforces `.max(72)` characters to match `bcryptjs` truncation semantics (`BCRYPT_COST = 10`). Multi-byte UTF-8 passwords up to 72 characters could exceed 72 UTF-8 bytes. | **Documented** — low practical risk; acceptable for current auth contract. |

---

## Verified Controls (No Deficiencies Found)

- **JWT Signing & Revocation (`server/src/services/authService.js`):** HS256 via `jose` (`SignJWT` / `jwtVerify`), `JWT_SECRET >= 32` characters enforced at startup (`env.js:27`), `authVersion` incremented on `POST /api/auth/logout` (`logoutUser`), immediately invalidating previously issued cookies (`IT-AUTH-05`).
- **Timing-Safe Login (`server/src/services/authService.js:73-84`):** Compares against `DUMMY_PASSWORD_HASH` when email does not exist, preventing timing-based email enumeration.
- **HttpOnly Cookies (`server/src/controllers/authController.js:22-29`):** `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `maxAge` synced to `JWT_TTL`.
- **Per-User Ownership (`server/src/services/jobService.js`, `eventService.js`, `dashboardService.js`):** All queries filter by `createdBy: req.user.id`; foreign jobs return `404 JOB_NOT_FOUND` (preventing ID existence disclosure); `toJobDto` strips `lockToken` and `requestFingerprint` (`IT-JOB-09`).
- **MongoDB Operator Injection Prevention (`server/src/schemas/*.js`):** Zod `.strict()` schemas on body/query/params, `validateHandlerPayload` enforcing primitive typed fields inside `payload`, `validateObjectIdParam` rejecting invalid ObjectIds (`400 INVALID_ID`), and `SORT_SPEC_MAP` 4-value allowlist (`jobsApi.test.js`).
- **Security Headers & Body Limits (`server/src/app.js:32,44`):** `helmet()` sets `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'self' ...`; `express.json({ limit: '64kb' })` maps oversized JSON to `413 PAYLOAD_TOO_LARGE`.
- **Isolated Metrics Server (`server/src/metrics/metricsServer.js`):** Bound to loopback `127.0.0.1:9101` (not exposed on Express `/api/*`), authenticated via `Authorization: Bearer <token>` hashed with SHA-256 and compared via `crypto.timingSafeEqual` (`>= 16` chars enforced when `METRICS_ENABLED=true`).

---

## Regression Tests Added (`server/tests/integration/auth.test.js`)

1. Rejects untrusted or malformed `Referer` on unsafe `POST` when `Origin` is absent (`403 FORBIDDEN`), while permitting matching `APP_ORIGIN` `Referer`.
2. Rejects signed JWT with non-ObjectId `sub` cleanly as `401 UNAUTHENTICATED` (no `CastError` 500).
3. Verifies Helmet headers (`x-content-type-options: nosniff`, `content-security-policy`) and confirms all protected `/api/jobs*`, `/api/dashboard/stats`, and `/api/auth/logout` routes reject unauthenticated calls with `401 UNAUTHENTICATED`.
