# QueueLens — Testing and Quality Assurance Plan

**Version:** 1.0  
**Date:** 2026-12-15  
**Quality goal:** Prove data ownership, queue correctness, retries, recovery, and the primary user workflow with repeatable tests.

## 1. Test strategy and pyramid

```mermaid
flowchart TB
    MAN[Manual browser QA + recorded walkthrough]
    INT[API + database + worker integration tests]
    UNIT[Fast unit tests: validation, state machine, backoff, formatters]
    UNIT --> INT --> MAN
```

| Layer | What it proves | Tooling | Expected volume |
|---|---|---|---|
| Unit | Pure functions and business rules | Vitest | Most tests; fast and deterministic. |
| Integration | Express routes, MongoDB persistence, transactions, worker claim/retry/lease behaviour | Vitest + Supertest + Docker `rs0` MongoDB replica-set test DB | Focus on critical state transitions and authorization. |
| UI component | Loading/error/empty states and user interaction | Vitest + Testing Library + user-event | Cover the primary screens/components. |
| Browser E2E | Real browser routing, cookie auth/logout/expiry, `<dialog>` focus & Escape, `360 px` layout, retention CLI UI check, and live API + worker lifecycles | Playwright (`@playwright/test`) over `client/dist` + API + worker (`retries: 0`) | 6 automated end-to-end specs in CI (`client/e2e/queuelens.spec.js`). |
| Manual | Exploratory layout, Postman workflow, local live-demo recording | Browser + Postman + MongoDB Compass | Verification walkthrough captured in `docs/assets/`. |

## 2. Test tooling and commands

Planned commands (implement these scripts in the matching workspace package files):

```bash
# All unit tests
npm test

# Backend unit tests
npm run test:unit -w server

# Backend integration tests (requires Docker single-node rs0 replica set)
MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' RATE_LIMIT_ENABLED=false npm run test:integration -w server

# Frontend tests
npm test -w client

# Lint and production build
npm run lint
npm run build

# Playwright browser E2E suite (requires built client/dist and Docker rs0 MongoDB)
npm run test:e2e

# One-shot retention cleanup CLI
npm run retention -w server

# Start app and worker in separate terminals
npm run dev
npm run dev:worker
```

Run tests against the Docker single-node `rs0` replica set (`docker-compose.yml` + `rs.initiate(...)` in `PRD.md` §3). Multi-document transactions in the application tests require replica-set transaction support. Never run integration tests against production data. Integration test runs may set `RATE_LIMIT_ENABLED=false` (except in dedicated rate-limit tests) so repeated test requests do not trigger `429 RATE_LIMITED`.

## 3. Unit test coverage

### Backend unit tests

| File | Cases |
|---|---|
| `server/tests/unit/backoff.test.js` | First retry delay; second retry delay; cap at max delay; attempt bounds; invalid settings rejected. |
| `server/tests/unit/env.test.js` | Default environment parsing; short/missing `JWT_SECRET` rejection; invalid numeric worker bounds. |
| `server/tests/unit/handlerSchemas.test.js` | Valid payload for each handler; missing field; invalid email/dimensions/non-integer values; unknown strict keys rejected; oversized payload; unsupported job type. |
| `server/tests/unit/jobState.test.js` | Allowed transitions; forbidden transition; `maxAttempts` includes initial attempt; `lastError` sanitization. |
| `server/tests/unit/metrics.test.js` | Strict Prometheus label allowlist enforcement (`type`, `status`, `outcome`, `worker_id`), forbidden ID rejection, deterministic `worker_id` bucketing, and `METRICS_ENABLED` token validation. |
| `server/tests/unit/models.test.js` | `User` normalization & DTO projection; `Job` enums & integer bounds; `JobEvent` enums; password complexity schema. |
| `server/tests/unit/requestFingerprint.test.js` | Stable canonical SHA-256 fingerprint; object key order independence; defaulted `runAt` excluded vs. explicit `runAt` included; mismatched payload detection. |
| `server/tests/unit/retention.test.js` | `30d`/`90d`/`24h` cutoff calculation; invalid retention threshold rejection; `RETENTION_*` env parsing. |

### Frontend unit/component tests

- `App.test.jsx`: unauthenticated visitor redirects cleanly to `/login`.
- `LoginPage.test.jsx`: invalid client input prevents request; server credential error is generic.
- `DashboardPage.test.jsx`: empty state + `"—"` rendered when `successRate === null`; error state retry action.
- `JobsPage.test.jsx`: list rendering, status filter query updates, empty filtered reset, and error retry state.
- `JobDetailsPage.test.jsx`: dead job details, tabs, timeline, empty-body manual retry dialog, and ownership-safe 404 message.
- `DLQPage.test.jsx`: confirms manual retry via native `<dialog>` and posts to `/api/jobs/:jobId/retry`.
- `CreateJobDialog.test.jsx`: native `<dialog>` opens via `showModal()`, closes on Escape, converts `datetime-local` to UTC ISO, and submits.
- `JobStatusBadge.test.jsx`: each valid status maps to visible status text and appropriate style.
- `JobFilters.test.jsx`: selecting status/type updates controlled values and clears active filters.
- `EventTimeline.test.jsx`: events render chronologically; empty state is announced.
- `formatters.test.js`: `successRate` null formatting, priority/timestamp formatting, and `datetime-local` UTC conversion.

## 4. Integration test matrix

### Authentication and owner isolation

| ID | Scenario | Expected result |
|---|---|---|
| IT-AUTH-01 | Register valid user | 201; password hash stored; cookie issued; User DTO excludes `passwordHash` and `authVersion`. |
| IT-AUTH-02 | Register same email twice | Second request 409; one user exists. |
| IT-AUTH-03 | Login with wrong password | 401 generic error; no cookie. |
| IT-AUTH-04 | Protected request without cookie | 401. |
| IT-AUTH-05 | Logout then reuse prior token | 401 because `authVersion` changed. |
| IT-AUTH-06 | User A requests User B job | 404; no data returned. |
| IT-AUTH-07 | User A retries User B dead job | 404; state unchanged. |

### Job API and persistence

| ID | Scenario | Expected result |
|---|---|---|
| IT-JOB-01 | Create valid SEND_EMAIL job | 201; status queued; owner set from session. |
| IT-JOB-02 | Create unknown job type | 400; no document created. |
| IT-JOB-03 | Create invalid handler payload | 400 with field-level safe details. |
| IT-JOB-04 | Create payload over 16 KiB | 413 with standard `{ error: { code: "PAYLOAD_TOO_LARGE", ... } }` JSON envelope; no job created. |
| IT-JOB-05 | Reuse same idempotency key (matching vs. mismatched) | Matching `requestFingerprint` (excluding defaulted `runAt`) returns `200` existing job; differing parameters return `409 IDEMPOTENCY_CONFLICT`. |
| IT-JOB-06 | List jobs with status/type/page/sort filters | Only matching owned jobs; correct pagination metadata; allowlisted `sort` works and invalid `sort` returns `400 VALIDATION_ERROR`. |
| IT-JOB-07 | Get malformed ObjectId | 400 INVALID_ID. |
| IT-JOB-08 | Get missing/foreign job | 404 JOB_NOT_FOUND. |
| IT-JOB-09 | Inspect serialized Job response on list and detail endpoints | `lockToken` and `requestFingerprint` are never present in response JSON. |

### Worker and concurrency

| ID | Scenario | Expected result |
|---|---|---|
| IT-WRK-01 | One due queued job; one worker | One claim; status active then completed. |
| IT-WRK-02 | Two concurrent claimers; one due job | Exactly one successful claim; one current lock token. |
| IT-WRK-03 | Two concurrent claimers; multiple jobs | No job has two current owners; claimed IDs are unique. |
| IT-WRK-04 | Future `runAt` | No worker claim before due time. |
| IT-WRK-05 | Priority ordering | Higher-priority eligible job is selected first in deterministic fixture. |
| IT-WRK-06 | Handler succeeds | Result persisted; `completedAt` set; `lastError` and lock fields unset; completion event exists. |
| IT-WRK-07 | Handler throws | `lastError` set; failure event created; retry or dead transition follows policy. |
| IT-WRK-08 | Old lock token attempts completion | No update; current state and new lock are unchanged. |
| IT-WRK-09 | Worker receives SIGTERM | Stops claiming and lease sweeps; in-flight tasks finish within `WORKER_SHUTDOWN_GRACE_MS` or recover via lease expiry. |

### Retry, DLQ, idempotency and recovery

| ID | Scenario | Expected result |
|---|---|---|
| IT-REL-01 | Fail first attempt, then succeed | Queued with next runAt, then completed; `lastError` cleared on completion; correct events ordered `{ createdAt: 1, _id: 1 }`. |
| IT-REL-02 | Fail all `maxAttempts` | Dead after exactly `maxAttempts` claims; DLQ event exists. |
| IT-REL-03 | Retry dead job manually | Empty-body `POST /retry` moves dead job to `queued`, increments `retryGeneration`, resets `attemptsMade` to `0`, auto-resets `payload.failUntilAttempt` to `0`, clears `startedAt`/`result`/`lastError`/lock fields, preserves history and `requestFingerprint`, and succeeds on next execution. |
| IT-REL-04 | Retry active or queued job manually | 409 JOB_NOT_RETRYABLE. |
| IT-REL-05 | Active lease expires with attempts remaining | Requeued by independent `LeaseRecovery` pass even when claim slots are full; `LEASE_EXPIRED` and `RETRY_SCHEDULED` recorded. |
| IT-REL-06 | Active lease expires after final claim | Dead and DLQ event recorded. |
| IT-REL-07 | Old worker heartbeat after re-claim | Rejected due to lock-token mismatch; old worker aborts without writing `JOB_FAILED`. |
| IT-REL-08 | Same idempotency key used by different users | Each user may create their own job. |
| IT-REL-09 | Handler exceeds `JOB_HANDLER_TIMEOUT_MS` | Aborts handler, records `JOB_FAILED` with timeout error, clears heartbeat interval, and transitions to retry or `dead`. |

Use an injectable clock and short test lease settings rather than sleeping for 15 seconds in every test. Use deterministic handler fixtures; don't rely on real network calls or wall-clock timing where avoidable.

## 5. Browser smoke verification (Automated Playwright E2E)

*(Automated in P7a via [`client/e2e/queuelens.spec.js`](../client/e2e/queuelens.spec.js) against `client/dist` + production Express API + separate worker process with `RATE_LIMIT_ENABLED=false`, `E2E_PORT=5055` `[DEFAULT ASSUMED]`, `MONGODB_E2E_URI=mongodb://127.0.0.1:27017/queuelens_e2e?replicaSet=rs0` `[DEFAULT ASSUMED]`, and `JOB_POLL_INTERVAL_MS=250` `[DEFAULT ASSUMED]`.)*

### Smoke-01 — Successful job lifecycle

1. Register or sign in as test user.
2. Open Jobs and create a `GENERATE_REPORT` job with no forced failure.
3. Verify it appears as queued/active and eventually completed.
4. Open job details and verify result plus `JOB_CREATED`, `JOB_CLAIMED`, `JOB_COMPLETED` timeline entries.

### Smoke-02 — Dead job manual retry

1. Create a report job configured to fail for at least `maxAttempts` attempts (e.g., `failUntilAttempt = 5`, `maxAttempts = 2`).
2. Wait until it appears in Dead Letter Queue.
3. Open details and verify last error and timeline.
4. Click Retry and confirm in the native confirmation `<dialog>` (which triggers empty-body `POST /api/jobs/:jobId/retry` and resets `payload.failUntilAttempt` to `0`).
5. Verify new generation and completed status while all prior generation 0 events remain.

### Automated E2E coverage notes

- `Smoke-01`, `Smoke-02`, cookie logout + expired JWT check, native `<dialog>` focus/Escape check, and `360 px` mobile layout run cleanly with `retries: 0` and per-test synthetic user cleanup via `server/scripts/cleanupE2eUser.js`.

## 6. Coverage targets

These are targets, not measured results:

| Area | Target |
|---|---:|
| Backoff, state machine, handler validation utilities | >= 90% line coverage |
| Backend services and worker logic | >= 80% line coverage |
| Backend overall | >= 75% line coverage |
| Frontend business components | >= 60% line coverage |
| Entire repository | Report actual coverage; do not inflate with trivial tests. |

If the 72-hour window is tight, prioritize complete tests for claim exclusivity, owner isolation, retry/DLQ, lease recovery, and one end-to-end lifecycle over chasing a repository-wide percentage.

## 7. Test data strategy

- Use deterministic fixtures with synthetic email addresses such as `demo@example.test`.
- Each test creates a fresh user and jobs in a dedicated test database.
- Clear only test collections between tests; never call `dropDatabase()` against an unvalidated URI.
- Use a fixed clock or injected `now()` in retry/lease utilities.
- Seed demo records through `server/scripts/seedDemo.js` (implemented in P4) only after confirming the target database name is not production.
- The seed script must be idempotent or require an explicit `--reset-demo` flag before deletion.
- No real email addresses, secrets, uploaded files, or personal data in fixtures.

## 8. CI gates

GitHub Actions must block a merge/build on:

- Dependency installation failure (`npm ci`).
- Lint failure (`npm run lint` using ESLint 9).
- Backend unit or integration test failure (against a Docker/service `mongo:8` container configured with `--replSet rs0` + `rs.initiate()`).
- Frontend unit test failure.
- React production build failure.
- Playwright browser E2E failure (`npm run test:e2e`, uploading traces/screenshots on failure only).

Security checks:

- Run `npm audit --omit=dev` and review findings. A failing high/critical production dependency advisory blocks submission until fixed or documented with a justified mitigation.
- Verify `.env` is not tracked (`git status --ignored` and `git check-ignore .env`).
- Search repository for accidental secrets before making it public.
- Do not auto-fix dependency major versions during CI.

## 9. Manual QA checklist

### Account

- [ ] Register valid account.
- [ ] Duplicate email is rejected.
- [ ] Login with incorrect password shows generic error.
- [ ] Refreshing a protected page preserves session until expiry.
- [ ] Logout returns user to login and protected API requests fail.

### Job creation and list

- [ ] Create each of the three handler types.
- [ ] Invalid payload is rejected with useful field error.
- [ ] Job is persisted before worker execution.
- [ ] Future scheduled job stays queued until due.
- [ ] Filter by all four statuses and test `sort` options.
- [ ] Pagination and empty/no-results states work.

### Worker and reliability

- [ ] Start worker in a separate terminal and observe structured logs.
- [ ] Run two worker processes; no duplicate active claim for one job.
- [ ] Successful job stores a result.
- [ ] Deterministic failure schedules retries with expected delay.
- [ ] Exhausted job appears in DLQ.
- [ ] Manual retry starts a new generation, resets `failUntilAttempt`, and preserves events.
- [ ] Stop worker while a job is active; after lease expiry, recovery runs.
- [ ] Old lock token cannot complete a recovered job.

### Security and UI

- [ ] User A cannot read or retry User B's job.
- [ ] No session token appears in localStorage.
- [ ] UI never shows raw stack traces or lock tokens.
- [ ] Keyboard-only navigation reaches all primary actions; native `<dialog>` traps focus and closes with Escape.
- [ ] Focus visible on buttons, links, inputs, dialogs.
- [ ] At 360 px width, main workflows remain usable.
- [ ] Status is distinguishable without color.

### Submission

- [ ] Public GitHub repository contains source and docs, not `.env`.
- [ ] README setup commands work from a clean clone (`docker compose up -d` + `rs.initiate` + `npm ci`).
- [ ] `npm ci`, tests, lint, and build succeed.
- [ ] Screenshots/local live-demo recording are current and show actual running functionality.
- [ ] Code0 log records 3–5 real activities and independent verification.

## 10. Performance and security testing plan

### Performance smoke test

- Seed 1,000 synthetic jobs across test user accounts via `seedDemo.js` or test helper.
- Run 10 concurrent read clients against `GET /api/jobs` and `GET /api/dashboard/stats`.
- Record p50/p95 latency, response errors, machine/DB tier, and dataset size.
- Verify query plans for job list and worker claim with MongoDB `explain("executionStats")`.
- Report measured values as observations, not generalized capacity claims.

### Security checks

- Try malformed/oversized payloads and unknown job types.
- Try MongoDB operator injection in filters/payload fields.
- Try cross-user job and event access.
- Try stale/expired JWT and replay after logout.
- Check rate limiting for repeated login failures.
- Confirm all unsafe requests reject untrusted Origin values.
- Inspect browser storage/cookies on localhost (`HttpOnly`, `SameSite=Lax`) and verify `COOKIE_SECURE=true` sets `Secure` in automated tests.
- Scan logs and source for passwords, cookies, JWTs, and connection strings.

## 11. Measured verification results (P5–P7, 2026-12-16)

### Automated suite results

| Check | Command | Outcome | Observed Counts |
|---|---|---|---|
| Dependency audit | `npm audit --omit=dev` | PASS | `found 0 vulnerabilities` |
| Lint | `npm run lint` | PASS | 0 ESLint errors, 0 warnings across server and client |
| Server unit tests | `npm test -w server` | PASS | 8 files, 26 tests passed (`metrics`, `models`, `handlerSchemas`, `retention`, `env`, `backoff`, `jobState`, `requestFingerprint`) |
| Client UI tests | `npm test -w client` | PASS | 11 files, 16 tests passed (`App`, `LoginPage`, `DashboardPage`, `JobsPage`, `CreateJobDialog`, `JobDetailsPage`, `DLQPage`, `JobFilters`, `JobStatusBadge`, `EventTimeline`, `formatters`) |
| Server integration tests | `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration` | PASS | 8 files, 43 tests passed (`auth`, `jobsApi`, `retryAndDlq`, `leaseRecovery`, `workerClaim`, `retention`, `metrics`, `health`) |
| Production build | `npm run build` | PASS | Built `client/dist/index.html` (0.50 kB), CSS (25.36 kB), JS (364.67 kB) |
| Playwright E2E | `npm run test:e2e` | PASS | 6 tests passed (`Smoke-01`, `Smoke-02`, logout + expired JWT, `<dialog>` focus/Escape, `360 px` mobile layout, retention CLI UI check) |
| GitHub Actions CI (`main`) | Run `49799082145` | PASS | `verify` job green in `1m41s` (`lint`, `rs0`, unit, integration, `build`, Playwright E2E) |

### Security and hygiene verification

- **Ignored secrets:** `git check-ignore -v .env` confirmed `.env` is ignored; `git ls-files .env` returned no tracked files; source scan across `server/src` and `client/src` found no hardcoded MongoDB URIs, JWT secrets, or password hashes.
- **Automated security controls verified:**
  - `IT-AUTH-01`–`07`, expired JWT rejection (`401 UNAUTHENTICATED`), `COOKIE_SECURE=true` (`Secure` cookie flag), `authVersion` revocation on logout, `403 FORBIDDEN` on untrusted `Origin`, `413 PAYLOAD_TOO_LARGE` JSON envelope, and `429 RATE_LIMITED` rate-limit enforcement.
  - `IT-JOB-09` confirmed `lockToken` and `requestFingerprint` are stripped from job list and detail DTOs; `jobsApi.test.js` confirmed MongoDB operator injection (`?status[$ne]=...` and `$where`/`$ne` in payload) is rejected with `400 VALIDATION_ERROR`.

### Performance smoke test and MongoDB `explain("executionStats")`

- **Environment:** Local Linux host running Node `v26.15.0` and Docker `mongo:8` (`rs0` single-node replica set).
- **Seed dataset:** `npm --workspace=server run seed:demo -- --reset-demo --count=1000` (`1,000` jobs, `1,800` events for `demo@example.test`), reset back to `8` curated fixtures after benchmarking.
- **Load profile:** `10` concurrent authenticated read clients issuing `5` requests each (`50` requests per endpoint total) with rate limiting disabled (`RATE_LIMIT_ENABLED=false`) against local `createApp()`:
  - `GET /api/jobs?status=queued&limit=20&sort=createdAt_desc`: `errors = 0`, `p50 = 21.89 ms`, `p95 = 64.38 ms`, `max = 69.23 ms`.
  - `GET /api/dashboard/stats`: `errors = 0`, `p50 = 20.32 ms`, `p95 = 35.20 ms`, `max = 41.17 ms`.
- **Query plans on 1,000-job dataset:**
  - Job list (`{ createdBy, status }` sorted by `{ createdAt: -1 }`, limit `20`): `IXSCAN` using `createdBy_1_status_1_createdAt_-1`, `nReturned = 20`, `totalKeysExamined = 20`, `totalDocsExamined = 20`, `inMemorySort = false`, `executionTimeMillis = 0`.
  - Worker claim (`{ status: 'queued', runAt: { $lte: ... } }` sorted by `{ priority: -1, createdAt: 1 }`, limit `1`): `IXSCAN` using `status_1_priority_-1_createdAt_1_runAt_1`, `nReturned = 1`, `totalKeysExamined = 1`, `totalDocsExamined = 1`, `inMemorySort = false`, `executionTimeMillis = 0`.

### Known limitations and deferred manual steps

- **Coverage report:** `@vitest/coverage-v8` is not installed in the workspace dependencies, so line-coverage percentages were not measured (tests focused on behavioral correctness across the §3 and §4 matrices instead of synthetic coverage targets).
- **Live Chrome verification update (P6) & P7a–P7c verification:** Headless Google Chrome (`1440×900` desktop and `360×800` mobile) verified the compiled production bundle served by `NODE_ENV=production npm run start -w server` + `NODE_ENV=production npm run worker -w server` across login, dashboard, jobs list, native `<dialog>` job creation, `JOB_COMPLETED` timeline updates (fixed `JobDetailsPage.jsx` event invalidation on `job.updatedAt`), DLQ manual retry, `360 px` layout (`scrollWidth === 360`), `0` console/page/network errors, and captured screenshots + `queuelens-local-demo.mp4` in `docs/assets/`. In **P7a–P7c (`L-011`, `L-004`, `L-007`)**, `npm run test:e2e` verified 6 automated Playwright scenarios (`retries: 0`), `explain("executionStats")` confirmed unchanged `IXSCAN` on `claimNextJob` plus `COUNT_SCAN` (`totalDocsExamined: 0`) for `queuelens_queue_depth`, unit/integration suites verified label allowlist compliance and `401` on unauthenticated `/metrics` scrapes, and a live `curl` run against seeded demo jobs observed retry, DLQ, lease-recovery, histogram, and queue-depth metrics incrementing.
