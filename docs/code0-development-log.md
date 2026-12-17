# QueueLens — Code0 Development Activity Log

> Fill this file during development. Record only activities that actually happened. Do not copy the example wording as evidence unless it accurately describes your session. Keep screenshots or short clips in `docs/assets/` and refer to them below.

## Code0 setup

| Item | Actual value |
|---|---|
| Code0 extension version | TBD (not yet opened in VS Code; P0 executed with Antigravity AI coding agent) |
| Date configured | 2026-12-16 (baseline environment & repo initialized) |
| Connected coding agent/provider | Antigravity (Gemini 4 Hydrogen) |
| Repository indexed | No — verify after opening in VS Code Code0 extension |
| Code0 access issue, if any | None reported; extension verification pending |

## P0 Runtime & Package Baseline (`npm ls` / `TECH_STACK.md` §6)

- **Node.js / npm:** `v26.15.0` / `11.21.3` (via `nvm`)
- **Core packages installed:** `react@19.3.1`, `vite@8.4.4`, `express@5.3.0`, `mongoose@9.13.6`, `zod@4.6.7`, `tailwindcss@4.3.5`, `eslint@9.39.5`, `vitest@4.1.12`
- **Audit (`npm audit --omit=dev`):** `0 vulnerabilities`

## Activity 1 — Architecture review and P0 workspace setup

- **Date:** 2026-12-16
- **Code0 mode/capability used:** Antigravity pre-build design review & P0 scaffolding session (Code0 VS Code extension not yet run)
- **Prompt/task actually submitted:** Review `docs/` as one system, resolve 9 design decisions cleanly across specs, and implement P0 (`P0-T01`–`P0-T06`).
- **What Code0/agent returned:** Identified 5 critical and 7 major spec gaps (including lease recovery starvation, single-worker `WriteConflict` risk, ESR index note, `failUntilAttempt` manual-retry reset, and Express 5 wildcard syntax), updated all 8 spec docs, and scaffolded npm workspaces, Docker `rs0` MongoDB, Express API, worker entry point, ESLint 9, Vitest, and GitHub Actions CI.
- **What I independently checked:** Ran `npm run lint`, `npm test`, `npm run test:integration` against Docker `mongo:8` `rs0`, `npm run build`, live `/api/health/live` & `/api/health/ready` curls, and worker `SIGTERM` shutdown.
- **Changes accepted/rejected and why:** Kept Node 26 baseline via `nvm` instead of downgrading docs to Node 24; adjusted ESLint 9 JSX `no-unused-vars` pattern (`varsIgnorePattern: '^[A-Z_]'`) after initial lint failed on JSX component imports.
- **Final outcome:** P0 complete; lint, 4 unit tests, 3 integration tests, and Vite build pass.
- **Evidence:** `package-lock.json`, `docker-compose.yml`, `server/tests/integration/health.test.js`

## Activity 2 — Database models and REST APIs

- **Date:** 2026-12-16
- **Code0 mode/capability used:** Antigravity P1 implementation session (VS Code Code0 extension still pending)
- **Prompt/task actually submitted:** Implement P1 (`P1-T01`–`P1-T04`): `User`, `Job`, and `JobEvent` models, indexes/migration, bcrypt + JWT cookie auth, `authVersion` revocation, Origin/rate-limit middleware, and auth integration tests.
- **What Code0/agent returned:** Created `User`, `Job` (with `requestFingerprint`), and `JobEvent` models, `scripts/migrate.js`, `authSchemas.js`, `authService.js`, `authenticate.js`, `requireSameOrigin.js`, `rateLimiters.js`, `validate.js` (storing parsed output on `req.validated` for Express 5 read-only `req.query` compatibility), `authController.js`, `authRoutes.js`, and P1 unit/integration tests.
- **What I independently checked:** Ran `npm run migrate -w server`, `npm run lint`, `npm test`, `npm run test:integration` against Docker `rs0` MongoDB, `npm run build`, and live `curl` cookie-jar register/me/logout/me flow.
- **Tests/commands run and actual result:** `npm run lint` PASS; `npm test` PASS (7 server unit + 1 client unit); `npm run test:integration` PASS (13 integration tests); `npm run build` PASS.
- **Final outcome:** P1 complete; models, indexes, transactions, cookie auth, and revocation verified.
- **Evidence:** `server/src/models/`, `server/src/services/authService.js`, `server/tests/integration/auth.test.js`

## Activity 3 — Worker and atomic job claiming

- **Date:** 2026-12-16
- **Code0 mode/capability used:** Antigravity P2 implementation session (VS Code Code0 extension still pending)
- **Prompt/task actually submitted:** Implement P2 (`P2-T01`–`P2-T06`): handler/job schemas, job/event/dashboard REST APIs, allowlisted simulated handlers, atomic worker claiming, processor completion path, and vertical-slice tests.
- **What Code0/agent returned:** Implemented `handlerSchemas.js` (`assertWithinPayloadLimit` before Zod field checks for `413`), `jobSchemas.js` (4-value `sort` allowlist + `INVALID_ID` middleware), `eventService.js`, `jobService.js`, `dashboardService.js`, `jobController.js`, `dashboardController.js`, `jobRoutes.js`, `dashboardRoutes.js`, `registry.js` + 3 handlers, `claimNextJob.js` (sequential per-tick claims + `session.withTransaction()` + `updatePipeline` `$ifNull` `startedAt` + `.select('+lockToken')`), `jobProcessor.js`, `workerLoop.js`, and P2 unit/integration tests.
- **What I independently checked:** Ran `npm run lint`, `npm test`, `npm run test:integration`, `npm run build`, and a live two-process test (`server.js` + `npm run dev:worker`) creating a `GENERATE_REPORT` job and verifying `JOB_CREATED` -> `JOB_CLAIMED` -> `JOB_COMPLETED` transitions.
- **Tests/commands run and actual result:** `npm run lint` PASS; `npm test` PASS (11 server unit + 1 client unit); `npm run test:integration` PASS (26 integration tests); `npm run build` PASS.
- **Final outcome:** P2 vertical slice complete and verified across separate API and worker processes.
- **Evidence:** `server/src/workers/claimNextJob.js`, `server/src/workers/jobProcessor.js`, `server/tests/integration/workerClaim.test.js`

## Activity 4 — Retry, DLQ, and lease recovery

- **Date:** 2026-12-16
- **Code0 mode/capability used:** Antigravity P3 implementation session (VS Code Code0 extension still pending)
- **Prompt/task actually submitted:** Implement P3 (`P3-T01`–`P3-T06`): capped exponential backoff, heartbeat, independent `LeaseRecovery` timer, graceful shutdown, `requestFingerprint` idempotency (`200` / `409`), DLQ manual retry (auto-resetting `failUntilAttempt = 0`), `explain("executionStats")` check, and reliability tests.
- **What Code0/agent returned:** Implemented `backoff.js`, `requestFingerprint.js`, `jobTransitions.js`, `heartbeat.js`, `leaseRecovery.js`, `shutdown.js`, updated `jobProcessor.js`, `workerLoop.js`, `worker.js`, `jobService.js`, `jobController.js`, `jobRoutes.js`, and added unit/integration tests covering `IT-REL-01`–`09`, `IT-AUTH-07`, `IT-JOB-05`, `IT-WRK-09`, and claim-index `explain("executionStats")`.
- **What I independently checked:** Ran `npm run lint`, `npm test`, `npm run test:integration`, `npm run build`, and a live two-process demo (`failUntilAttempt=1` retry-to-complete + `failUntilAttempt=5, maxAttempts=2` dead -> manual retry -> generation 1 completion).
- **Tests/commands run and actual result:** `npm run lint` PASS; `npm test` PASS (17 server unit + 1 client unit); `npm run test:integration` PASS (36 integration tests); `npm run build` PASS.
- **Final outcome:** P3 queue reliability complete and verified across unit, integration, and live two-process runs.
- **Evidence:** `server/src/workers/leaseRecovery.js`, `server/tests/integration/retryAndDlq.test.js`, `server/tests/integration/leaseRecovery.test.js`

## Activity 5 — Frontend MVP, QA hardening, and local packaging (P4–P6)

- **Date:** 2026-12-16
- **Code0 mode/capability used:** Antigravity P4–P6 implementation, headless Chrome verification, and packaging session (VS Code Code0 extension not used)
- **Prompt/task actually submitted:** Implement P4 (`P4-T01`–`P4-T07`), P5 (`P5-T01`–`P5-T05`), and P6 (`P6-T01`–`P6-T03`), including frontend views, `seedDemo.js`, security/performance hardening, production runtime verification, README, and demo assets.
- **What Code0/agent returned:**
  - Built React 19 UI under `client/src/` with native `<dialog>` and `<select>`, `JobsPage`, `JobDetailsPage`, `DLQPage`, `DashboardPage`, `LoginPage`, `RegisterPage`, and `server/scripts/seedDemo.js`.
  - Extracted pure state-machine helpers in `jobTransitions.js`, expanded unit (`19` server + `16` client) and integration (`38` tests including expired JWT, MongoDB operator injection, and `explain("executionStats")`) coverage, fixed `client/dist` relative resolution in `server/src/app.js` and `JobDetailsPage.jsx` event invalidation on `job.updatedAt`, verified local production-mode runtime (`http://localhost:5000`), captured `docs/assets/*.png` + `docs/assets/queuelens-local-demo.mp4`, and authored root `README.md`.
- **What I independently checked:**
  - Ran `npm audit --omit=dev` (`0 vulnerabilities`), `.env` gitignore and source secret scans, `npm run lint`, `npm test`, `npm run test:integration`, `npm run build`, 1,000-job / 10-client load smoke test (`p95 = 64.38 ms` on `/api/jobs`, `35.20 ms` on `/api/dashboard/stats`, `IXSCAN` on list and claim queries), and live headless Chrome walkthrough on `http://localhost:5000` (`0` console errors, `0` exceptions, `0` unexpected 4xx/5xx responses, `360 px` zero overflow).
- **Tests/commands run and actual result:** `npm run lint` PASS; `npm test` PASS (`19` server unit + `16` client UI); `npm run test:integration` PASS (`38` tests); `npm run build` PASS; `npm audit --omit=dev` PASS (`0 vulnerabilities`).
- **Final outcome:** P4, P5, and P6 complete; verified application, documentation, screenshots, and local demo recording ready for submission.
- **Evidence:** `README.md`, `docs/TESTING_AND_QA.md`, `docs/assets/`

## Activity 6 — Post-MVP extensions (`P7a`–`P7c`: `L-011`, `L-004`, `L-007`)

- **Date:** 2026-12-16
- **Code0 mode/capability used:** Antigravity P7 phased implementation and GitHub Actions CI verification
- **Prompt/task actually submitted:** Implement approved Post-MVP items in three branches (`L-011` Playwright E2E, `L-004` retention/archiving, `L-007` Prometheus metrics), update docs and `README.md`, fix CI retention CLI `JWT_SECRET`, and merge to `main`.
- **What Code0/agent returned:** Added `client/playwright.config.js` + `client/e2e/queuelens.spec.js` + CI E2E gate (`L-011`), `server/src/services/retentionService.js` + partial retention indexes + `runRetention.js` (`L-004`), `server/src/metrics/workerMetrics.js` + `metricsServer.js` (`L-007`), explain-back notes in `docs/explain/`, `CHANGELOG.md`, and updated `README.md`.
- **What I independently checked:** Ran 3 consecutive local E2E runs (`5 passed`), proved deliberate failure artifact generation, compared `explain("executionStats")` before/after retention indexes (`status_1_priority_-1_createdAt_1_runAt_1` `IXSCAN` preserved; `COUNT_SCAN` `totalDocsExamined: 0` for queue depth), ran live `curl` verification against `127.0.0.1:9101/metrics` (`401` unauthenticated, `404` on API `/api/metrics`, counters moving on retry/DLQ/recovery), and verified GitHub Actions CI run `49799082145` on `main` (`4d93601`) green in `1m41s`.
- **Tests/commands run and actual result:** `npm run lint` PASS; `npm test` PASS (`26` server unit + `16` client UI); `npm run test:integration` PASS (`43` tests); `npm run build` PASS; `npm run test:e2e` PASS (`6` tests); `npm audit --omit=dev` PASS (`0 vulnerabilities`); GitHub Actions `main` CI (`49799082145`) PASS.
- **Final outcome:** `L-011`, `L-004`, and `L-007` merged to `main` (`4d93601`) with all docs, `README.md`, and `CHANGELOG.md` synchronized.
- **Evidence:** `client/e2e/queuelens.spec.js`, `server/src/services/retentionService.js`, `server/src/metrics/`, `docs/explain/`, `CHANGELOG.md`

## Activity 7 — Engineering Audit: Architecture Analysis (2026-12-17)

1. **Objective:** Trace the complete QueueLens job lifecycle (`CreateJobDialog` → API → Express routes → validation → controller → service → MongoDB transaction → `JobEvent` → background worker → atomic claim → handler execution → completion/failure → retry/DLQ → frontend updates) without modifying production code unnecessarily.
2. **Actual AI tool used:** Antigravity (Gemini 4 Hydrogen), recorded under `docs/code0-evidence/` per assignment evidence convention. (Note: Code0 VS Code extension was not used in this session.)
3. **Prompt submitted:** Perform Activity 1 (Architecture Analysis) on `code0-audit`, producing an architecture review, feature-to-file mapping, Mermaid sequence diagram, and architectural observations.
4. **AI analysis and recommendations:** Verified and updated the existing draft in `docs/code0-evidence/architecture-review.md` (corrected date to `2026-12-17`, added `app.js` middleware layer `helmet`/`requestId`/`express.json`/`cookieParser`/`requireSameOrigin`, added `User` model details, corrected `rateLimiters.js` description from user-based to IP-based, documented `LeaseRecovery` and `RetentionService` timers, and fixed duplicate numbering).
5. **Files inspected:** `client/src/features/jobs/CreateJobDialog.jsx`, `client/src/features/jobs/jobsApi.js`, `client/src/lib/apiClient.js`, `client/src/features/jobs/JobsPage.jsx`, `client/src/features/jobs/JobDetailsPage.jsx`, `client/src/features/jobs/DLQPage.jsx`, `client/src/features/dashboard/DashboardPage.jsx`, `server/src/app.js`, `server/src/routes/jobRoutes.js`, `server/src/controllers/jobController.js`, `server/src/services/jobService.js`, `server/src/services/eventService.js`, `server/src/models/*.js`, `server/src/workers/*.js`, `server/src/jobs/*.js`, `docs/code0-evidence/architecture-review.md`.
6. **Files modified:** `docs/code0-evidence/architecture-review.md` (no production code modified).
7. **Independent verification:** Cross-checked every file path, function/symbol name, index definition, and polling interval against checked-out source files.
8. **Tests executed:** Baseline suite (`npm run lint`, `npm test`, `npm run build`, `npm run test:integration` against Docker `mongo:8` `rs0`).
9. **Actual results:** `npm run lint` PASS; `npm test` PASS (`27` server unit + `24` client UI); `npm run test:integration` PASS (`43` integration tests); `npm run build` PASS.
10. **Final engineering decisions:** Preserved existing architecture and API contracts; documented technical debt accurately without speculative production edits.

---

## Activity 8 — Engineering Audit: Security Audit (2026-12-17)

1. **Objective:** Audit JWT authentication, HttpOnly cookies, CSRF/Origin validation, ownership checks, MongoDB injection prevention, Zod validation, rate limiting, password hashing, sensitive logging, and metrics endpoint authentication; implement justified fixes and regression tests.
2. **Actual AI tool used:** Antigravity (Gemini 4 Hydrogen).
3. **Prompt submitted:** Perform Activity 2 (Security Audit) with severity classifications, exact file references, verified improvements, and regression tests.
4. **AI analysis and recommendations:**
   - **Medium (`SEC-01`):** `server/src/utils/logger.js` lacked `res.headers["set-cookie"]`, `*.lockToken`, `*.METRICS_AUTH_TOKEN`, and `*.MONGODB_URI` in `redact.paths` while `pinoHttp` logs response headers in non-test environments.
   - **Medium (`SEC-02`):** `jobCreateLimiter` in `server/src/middleware/rateLimiters.js` keys by IP rather than `req.user.id` and relies on `TRUST_PROXY` (`0` default) behind reverse proxies.
   - **Low (`SEC-03`):** `server/src/middleware/requireSameOrigin.js` checked `Origin` on unsafe methods but ignored `Referer` when `Origin` was absent.
   - **Low (`SEC-04`):** `verifySessionToken` in `server/src/services/authService.js` called `User.findById(payload.sub)` without `mongoose.Types.ObjectId.isValid(payload.sub)` guard or `.lean()`.
   - **Low/Info (`SEC-05`, `SEC-06`):** `COOKIE_SECURE=false` default for local HTTP testing and `72`-char password limit matching `bcryptjs`.
5. **Files inspected:** `server/src/app.js`, `server/src/config/env.js`, `server/src/services/authService.js`, `server/src/controllers/authController.js`, `server/src/middleware/authenticate.js`, `server/src/middleware/requireSameOrigin.js`, `server/src/middleware/rateLimiters.js`, `server/src/middleware/validate.js`, `server/src/middleware/errorHandler.js`, `server/src/schemas/*.js`, `server/src/utils/logger.js`, `server/src/metrics/metricsServer.js`, `server/src/routes/*.js`.
6. **Files modified:** `server/src/middleware/requireSameOrigin.js`, `server/src/utils/logger.js`, `server/src/services/authService.js`, `server/tests/integration/auth.test.js`, `docs/code0-evidence/security-audit.md`.
7. **Independent verification:** Added 3 integration regression tests in `server/tests/integration/auth.test.js` proving `Referer` rejection (`403`), non-ObjectId `sub` handling (`401`), Helmet security headers, and `401` protection across all job/dashboard/logout routes.
8. **Tests executed:** `npm run lint`, `npm test`, `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration`.
9. **Actual results:** `npm run lint` PASS; `npm test` PASS (`27` server unit + `24` client UI); `npm run test:integration` PASS (`46` integration tests, including `13` in `auth.test.js`).
10. **Final engineering decisions:** Applied `SEC-01`, `SEC-03`, and `SEC-04` fixes; kept `jobCreateLimiter` IP-keyed and `COOKIE_SECURE=false` default to preserve proxy/local-HTTP compatibility while documenting deployment hardening (`COOKIE_SECURE=true`, `TRUST_PROXY=1`).

---

## Activity 9 — Engineering Audit: Worker Reliability & Testing (2026-12-17)

1. **Objective:** Audit concurrent job claiming, atomic MongoDB updates, lock-token CAS, heartbeats, crash/lease recovery, exponential backoff, retry exhaustion, DLQ transitions, manual retry, and concurrent idempotency; add missing tests using Vitest and `rs0` MongoDB.
2. **Actual AI tool used:** Antigravity (Gemini 4 Hydrogen).
3. **Prompt submitted:** Perform Activity 3 (Worker Reliability), identify missing tests, implement them against `rs0`, and run `npm test`, `npm run test:integration`, and `npm run lint`.
4. **AI analysis and recommendations:** Identified 5 missing integration scenarios not yet covered by existing `IT-WRK-*` / `IT-REL-*` tests: concurrent idempotency races (`201+200` and `201+409`), concurrent manual retry races (`200+409`), multi-attempt capped exponential backoff, successful heartbeat lease renewal preventing premature `LeaseRecovery`, and stale `lockToken` rejection on handler failure.
5. **Files inspected:** `server/src/workers/*.js`, `server/src/services/jobService.js`, `server/src/utils/backoff.js`, `server/tests/integration/workerClaim.test.js`, `server/tests/integration/retryAndDlq.test.js`, `server/tests/integration/leaseRecovery.test.js`.
6. **Files modified:** `server/tests/integration/retryAndDlq.test.js`, `server/tests/integration/leaseRecovery.test.js`, `server/tests/integration/workerClaim.test.js`, `docs/code0-evidence/reliability-testing.md`.
7. **Independent verification:** Executed all 5 newly added integration tests directly against Docker `mongo:8` `rs0` replica set.
8. **Tests executed:** `npm run lint`, `npm test`, `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration`.
9. **Actual results:** `npm run lint` PASS; `npm test` PASS (`27` server unit + `24` client UI); `npm run test:integration` PASS (`51` integration tests across `8` files).
10. **Final engineering decisions:** Confirmed atomic claim, unique partial index idempotency under concurrency, lock-token CAS on both completion and failure, and heartbeat lease extension behave reliably without production code changes.

---

## Activity 10 — Engineering Audit: Frontend Quality Review (2026-12-17)

1. **Objective:** Review `CreateJobDialog` and associated React components for validation, loading states, duplicate submissions, API errors, accessibility, keyboard navigation, responsiveness, and state management; implement justified fixes and RTL tests.
2. **Actual AI tool used:** Antigravity (Gemini 4 Hydrogen).
3. **Prompt submitted:** Perform Activity 4 (Frontend Quality), implement justified improvements and React Testing Library tests, and run `npm test` and `npm run build`.
4. **AI analysis and recommendations:** Found (1) missing synchronous `mutation.isPending` guard in `CreateJobDialog.handleSubmit`, (2) `Number("") === 0` silent coercion on `durationMs` and `failUntilAttempt`, (3) stale type-specific `fieldErrors` persisting across job-type switches, (4) `err.details` omitted from `serverError` on `400 VALIDATION_ERROR`, (5) 16 KiB payload error attached to `errors.name`, (6) missing focus-first-invalid-field and `aria-controls` on Advanced options, (7) missing `max-h-[90dvh] overflow-y-auto` on `ModalDialog` `<dialog>`, and (8) missing `role="tabpanel"` / `aria-controls` / Arrow-key navigation on `JobDetailsPage` tabs.
5. **Files inspected:** `client/src/features/jobs/CreateJobDialog.jsx`, `client/src/features/jobs/CreateJobDialog.test.jsx`, `client/src/features/jobs/JobDetailsPage.jsx`, `client/src/features/jobs/JobDetailsPage.test.jsx`, `client/src/components/ui/ModalDialog.jsx`, `client/src/features/auth/LoginPage.jsx`, `client/src/features/auth/RegisterPage.jsx`, `client/src/lib/formatters.js`, `client/src/styles/index.css`.
6. **Files modified:** `client/src/lib/validators.js`, `client/src/components/ui/ModalDialog.jsx`, `client/src/features/jobs/CreateJobDialog.jsx`, `client/src/features/auth/LoginPage.jsx`, `client/src/features/auth/RegisterPage.jsx`, `client/src/features/jobs/JobDetailsPage.jsx`, `client/src/features/jobs/CreateJobDialog.test.jsx`, `client/src/features/jobs/JobDetailsPage.test.jsx`, `docs/code0-evidence/frontend-review.md`.
7. **Independent verification:** Executed expanded RTL suite and production Vite bundle build.
8. **Tests executed:** `npm run lint`, `npm test`, `npm run build`.
9. **Actual results:** `npm run lint` PASS; `npm test` PASS (`27` server unit + `26` client RTL tests across `13` files); `npm run build` PASS (`vite build` in `349ms`).
10. **Final engineering decisions:** Preserved native `<dialog>` and `<select>` architecture while fixing numeric validation, duplicate-submit protection, API error detail visibility, modal viewport scrolling, and tablist keyboard navigation.

---

## Activity 11 — Engineering Audit: Code Quality & Maintainability Refactoring (2026-12-17)

1. **Objective:** Audit frontend and backend for duplicated logic, unnecessary queries, separation of concerns, error handling, abstractions, naming, performance, and dead code; apply small, justified refactorings preserving all API contracts.
2. **Actual AI tool used:** Antigravity (Gemini 4 Hydrogen).
3. **Prompt submitted:** Perform Activity 5 (Code Quality Review), apply small justified refactorings preserving API contracts, and run the full verification suite.
4. **AI analysis and recommendations:** Identified 7 duplicated `mongoose.startSession()` / `withTransaction()` / `endSession()` blocks across backend services and workers, duplicated idempotency lookup in `jobService.createJob`, duplicated `EMAIL_RE` across 3 frontend forms (extracted in Activity 10), and non-lean `User.findById` hydration in `verifySessionToken` (fixed in Activity 8).
5. **Files inspected:** `server/src/services/jobService.js`, `server/src/services/retentionService.js`, `server/src/workers/claimNextJob.js`, `server/src/workers/jobProcessor.js`, `server/src/workers/leaseRecovery.js`, `server/src/services/authService.js`, `client/src/App.jsx`, `client/src/app/App.jsx`.
6. **Files modified:** `server/src/utils/transaction.js`, `server/src/services/jobService.js`, `server/src/workers/claimNextJob.js`, `server/src/workers/jobProcessor.js`, `server/src/workers/leaseRecovery.js`, `server/src/services/retentionService.js`, `docs/code0-evidence/maintainability-review.md`.
7. **Independent verification:** Ran full lint, unit, RTL, integration, and Vite production build suite after all refactoring edits.
8. **Tests executed:** `npm run lint`, `npm test`, `npm run build`, `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration`, `npm run test:e2e`.
9. **Actual results:** `npm run lint` PASS; `npm test` PASS (`27` server unit + `26` client RTL); `npm run build` PASS (`362ms`); `npm run test:integration` PASS (`51` tests across `8` files); `npm run test:e2e` PASS (`10` Playwright E2E tests in `38.3s`).
10. **Final engineering decisions:** Extracted `runInTransaction` and `findExistingIdempotentMatch` while keeping intentional multi-query ownership/state checks and existing API contracts untouched.

---

## Submission summary

QueueLens was designed, built, and verified across six structured phases (`P0`–`P6`):
1. **Design audit & P0 scaffolding:** Resolved spec contradictions (lease recovery starvation, ESR indexes, `failUntilAttempt` manual-retry reset, Express 5 route syntax) and bootstrapped npm workspaces, Docker `mongo:8` `rs0`, ESLint 9, Vitest, and CI.
2. **Auth, API, and worker core (`P1`–`P3`):** Implemented cookie JWT + `authVersion` revocation, strict Zod validation with `413`/`429` JSON envelopes, `requestFingerprint` idempotency (`200`/`409`), atomic transaction-guarded worker claim, heartbeat/independent lease recovery, and capped exponential retry/DLQ.
3. **Frontend & demo seed (`P4`):** Built dark-theme React 19 UI with native `<dialog>`/`<select>`, live polling, event timelines, `"—"` null `successRate` display, and idempotent `seedDemo.js`.
4. **Hardening & verification (`P5`–`P6`):** Verified `19` server unit, `16` client UI, and `38` backend integration tests, `0` audit vulnerabilities, `1,000`-job `IXSCAN` performance (`0` errors), production-mode Express + worker lifecycles, and live headless Chrome screenshots/video in `docs/assets/`. All commands, metrics, and remaining limitations (no coverage provider installed; Playwright/cloud hosting deferred to P7) are documented honestly in `README.md` and `docs/TESTING_AND_QA.md`.
