# QueueLens — Phased Implementation Plan

**Version:** 1.0  
**Date:** 2026-12-15  
**Deadline context:** Complete a demonstrable MVP within 72 clock hours of receiving the assessment.  
**Estimated focused effort:** About 40 hours for one developer; this is a planning estimate, not a guarantee. Reserve remaining deadline time for integration issues, verification, and submission.

## 1. Delivery strategy

Build one working vertical slice early: authenticated user → create job → MongoDB persistence → separate worker claim → simulated handler → completed status → event history. Then add reliability (retry, DLQ, lease recovery), UI polish, tests, and local packaging/recording.

Do not build the whole dashboard before proving the worker. The queue engine is the product's differentiator and highest technical risk.

## 2. Global prerequisites

- Node.js 26.x LTS and npm installed.
- Docker / Docker Compose installed for the local single-node `rs0` MongoDB replica set.
- Git and a public GitHub repository created.
- Code0 extension installed, account/organisation access enabled, repository indexed, and one coding agent/provider connected.
- Environment variables copied from `.env.example`; real secrets remain local/host-only.
- `docs/PRD.md`, `ARCHITECTURE.md`, `TECH_STACK.md`, `UI_DESIGN.md`, and `FOLDER_STRUCTURE.md` read before coding.

## 3. Phase overview

| Phase | Goal | Estimate | Depends on | Demoable increment |
|---|---|---:|---|---|
| P0 — Setup and tooling | Reproducible repository, Docker `rs0` MongoDB, API/client/worker skeletons, ESLint, Code0 and CI ready. | 4 h | None | Client and API start; health/ready endpoints work. |
| P1 — Data model and auth | MongoDB models, indexes, registration/login/logout, cookie auth. | 5 h | P0 | Register/login and protected `/me` work. |
| P2 — Core job vertical slice | Create/list/detail jobs; worker claims and completes simulated jobs. | 8 h | P1 | End-to-end queued → active → completed. |
| P3 — Queue reliability | Retries, DLQ, manual retry, idempotency (`requestFingerprint`), scheduling, lease recovery. | 7 h | P2 | Deterministic failure/retry/recovery demo. |
| P4 — Frontend MVP + demo seed | Auth pages, dashboard, Jobs, details/timeline, DLQ, polling, `seedDemo.js`. | 7.5 h | P1–P3 | User can operate the core queue in browser. |
| P5 — Testing and hardening | Unit/integration/UI tests, security and performance smoke tests (no Playwright E2E). | 6 h | P1–P4 | Critical test suite passes. |
| P6 — Local packaging & submission | Clean-clone verification, local prod-build test, README, screenshots/recording, Code0 evidence. | 2.5 h | P0–P5 | Public repository and reproducible recorded demo. |
| P7 — Approved Post-MVP extensions (`L-011`, `L-004`, `L-007`) | Implemented Playwright E2E, retention/archiving, and Prometheus worker metrics; remaining L-items stay in §11 Future Work. | Incremental | P6 | CI, retention, and metrics verified. |

## 4. P0 — Setup and tooling

**Goal:** Create a reproducible npm workspace with Docker single-node `rs0` MongoDB and separate client, API, and worker entry points.  
**Why this comes first:** Later work depends on stable package scripts, environment validation, ESLint, and replica-set database connectivity.

### Prerequisites

- Node 26, npm, Git, Docker, and Code0.
- Repository created with `main` branch and `.gitignore`.

### Tasks

| Task ID | Description and exact files/modules | Key outputs | Estimate |
|---|---|---|---|
| P0-T01 | Initialize npm workspace and root scripts. Create `package.json`, `.nvmrc`, `.gitignore`. | Workspaces `client` and `server`; `dev`, `dev:worker`, `worker` / `start` (in `server`), `test`, `lint`, `build`, `seed:demo` scripts. | 0.75 h |
| P0-T02 | Scaffold React/Vite app. Create `client/package.json`, `client/index.html`, `client/vite.config.js`, `client/src/main.jsx`, `client/src/App.jsx`, `client/src/styles/index.css`. | Vite runs; `/api` proxy points to port 5000. | 0.75 h |
| P0-T03 | Scaffold Express API. Create `server/package.json`, `server/src/app.js`, `server/src/server.js`, `server/src/routes/healthRoutes.js`. | Express starts, configures `TRUST_PROXY`, uses Express 5 `/{*splat}` SPA fallback in prod mode, and exposes `/api/health/live`. | 0.75 h |
| P0-T04 | Add validated environment and Docker replica-set DB setup. Create `docker-compose.yml`, `server/src/config/env.js`, `server/src/config/database.js`, `.env.example`. | Docker `mongo:8` `--replSet rs0` + `rs.initiate`; env includes `TRUST_PROXY`, `RATE_LIMIT_ENABLED`, `LEASE_RECOVERY_*`, `WORKER_SHUTDOWN_GRACE_MS`; `database.js` verifies replica-set support and sets `indexesReady`. | 1.0 h |
| P0-T05 | Add initial CI/lint/test configuration. Create `.github/workflows/ci.yml`, `eslint.config.js` (ESLint 9 + `@eslint/js` + `globals` + React hooks/refresh plugins), `client`/`server` test configs, root scripts. | CI installs, lints, boots `mongo:8` `--replSet rs0` + `rs.initiate()`, tests skeleton, and builds. | 0.5 h |
| P0-T06 | Record Code0 setup and baseline. Update existing template `docs/code0-development-log.md` (required submission evidence). | Record extension version, agent/provider, first repository analysis prompt/result. | 0.25 h |

### Acceptance criteria

- `docker compose up -d` and `rs.initiate(...)` produce a healthy transaction-capable `rs0` replica set.
- `npm install` completes from root and creates one `package-lock.json`.
- `npm run dev` starts Vite and Express.
- `npm run dev:worker` starts a worker bootstrap that connects then logs ready (or reports a clear missing-config error).
- `GET http://localhost:5000/api/health/live` returns HTTP 200.
- `GET /api/health/ready` returns 200 only after DB connection, replica-set check, and index setup (`indexesReady === true`).
- `npm run lint` runs ESLint 9 cleanly across `client` and `server`.
- `.env` is ignored by Git; `.env.example` contains names only.

### Tests

- Unit test environment parser rejects missing `JWT_SECRET`/invalid numeric worker settings.
- Health live/ready tests cover connected and disconnected state.
- CI can install, lint, and build the minimal client.

### Demo / verification

```bash
docker compose up -d
docker compose exec mongo mongosh --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })"
npm install
cp .env.example .env
# Fill JWT_SECRET in .env
npm run dev
# In a second terminal
npm run dev:worker
curl -i http://localhost:5000/api/health/live
curl -i http://localhost:5000/api/health/ready
npm run lint
npm run build
```

Expected: live returns 200; ready returns 200 with Docker `rs0` MongoDB; lint and build exit 0. The worker prints a structured ready log and remains running.

### Risks and fallback

- **Risk:** Docker replica-set member host resolution issues. **Fallback:** Verify `host: '127.0.0.1:27017'` matches `MONGODB_URI` in `.env`.
- **Risk:** Code0 access/agent setup delays implementation. **Fallback:** Record the access blocker, ask Frigga for enablement, and continue with ordinary VS Code development; do not claim Code0 usage that did not occur.

### Definition of Done

- [ ] Docker `rs0` setup, workspace, client, API, worker entry points, and env validation exist.
- [ ] Health routes behave as documented.
- [ ] Clean install, lint, and client build pass.
- [ ] First Code0 activity is documented truthfully.

## 5. P1 — Data model and authentication

**Goal:** Establish users, jobs, job events, database indexes, and secure cookie-based authentication.  
**Why now:** Jobs must have an owner and stable persistence before job APIs or workers are implemented.

### Prerequisites

- P0 complete; transaction-capable `rs0` MongoDB connection.

### Tasks

| Task ID | Description and exact files/modules | Key outputs | Estimate |
|---|---|---|---|
| P1-T01 | Implement models. Create `server/src/models/User.js`, `Job.js`, `JobEvent.js`. | Schemas/enums/timestamps matching `ARCHITECTURE.md` (including `requestFingerprint` on `Job`); no secrets returned. | 1.5 h |
| P1-T02 | Add database index initialization and migration script. Create/update `server/src/config/database.js`, `server/scripts/migrate.js`. | Unique email; owner/list; queue; lease; idempotency indexes; `{ jobId: 1, createdAt: 1, _id: 1 }` on `JobEvent`. | 0.75 h |
| P1-T03 | Implement auth service and middleware. Create `server/src/services/authService.js`, `server/src/middleware/authenticate.js`, `requireSameOrigin.js`, `rateLimiters.js`, `errorHandler.js`, `server/src/utils/AppError.js`. | bcrypt hash (10–72 char + 2-of-4 classes rule), JWT cookie, `authVersion` revocation, origin/rate limit (`429` JSON + `RATE_LIMIT_ENABLED`), and `413` JSON mapping. | 1.75 h |
| P1-T04 | Implement auth routes/controller/schemas. Create `server/src/controllers/authController.js`, `server/src/routes/authRoutes.js`, `server/src/schemas/authSchemas.js`; update `server/src/app.js`. | Register/login/logout/me API returning safe User DTO. | 1.0 h |

### Acceptance criteria

- User email is normalized and unique.
- Password is 10–72 chars with >= 2 character classes and stored only as a bcrypt hash.
- JWT cookie has `HttpOnly`, `SameSite=Lax`, correct path, and `Secure` when `COOKIE_SECURE=true`.
- Logout clears cookie and increments `authVersion` so a copied old JWT fails.
- Protected routes reject absent, expired, invalid, or revoked sessions.
- All database models and required indexes initialize without transaction errors.

### Tests

- `auth.test.js`: valid registration/login, duplicate email, invalid credentials, missing cookie, logout revocation, safe User DTO projection.
- Model tests: enum validation and unique email index behaviour.
- Middleware tests: invalid JWT, untrusted Origin on unsafe methods, `413`/`429` JSON error envelope.

### Demo / verification

```bash
npm run dev
# Use Postman or curl with cookie jar:
curl -i -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"name":"Demo User","email":"demo@example.test","password":"DemoPass!234"}' \
  http://localhost:5000/api/auth/register
curl -i -b cookies.txt http://localhost:5000/api/auth/me
curl -i -b cookies.txt -X POST http://localhost:5000/api/auth/logout
curl -i -b cookies.txt http://localhost:5000/api/auth/me
RATE_LIMIT_ENABLED=false npm run test:integration -w server
```

Expected: register returns 201; `/me` returns the safe user; after logout `/me` returns 401.

### Risks and fallback

- **Risk:** Cookie/origin configuration differs between Vite development and Express static serving. **Fallback:** Use same-origin Vite proxy in development and same-origin Express SPA serving in local prod mode; test both.
- **Risk:** Password hash/JWT work consumes time. **Fallback:** Keep one 12-hour cookie JWT and no refresh-token subsystem; do not add OAuth.

### Definition of Done

- [ ] All three models and required indexes exist.
- [ ] Four auth endpoints work.
- [ ] Auth and revocation tests pass.
- [ ] No token is stored in browser localStorage.

## 6. P2 — Core job vertical slice

**Goal:** A user can create a job; a separate worker claims it and completes a simulated handler; UI/API can read its event history.  
**Why now:** This is the earliest end-to-end proof of the product's defining functionality.

### Prerequisites

- P1 complete; User authentication works.

### Tasks

| Task ID | Description and exact files/modules | Key outputs | Estimate |
|---|---|---|---|
| P2-T01 | Define job and handler schemas. Create `server/src/schemas/jobSchemas.js`, `handlerSchemas.js`. | Request validation (`.int()`, `.strict()`, past `runAt` accepted), three allowlisted payload schemas, payload byte limit (`413`). | 0.75 h |
| P2-T02 | Implement job services and APIs. Create `server/src/services/jobService.js`, `dashboardService.js`, `server/src/controllers/jobController.js`, `dashboardController.js`, `server/src/routes/jobRoutes.js`, `dashboardRoutes.js`. | Create/list/get jobs with DTO projection (stripping `lockToken`/`requestFingerprint`), owner filters, 4-value `sort` allowlist (`createdAt_desc`, `createdAt_asc`, `priority_desc`, `runAt_asc`; invalid -> `400 VALIDATION_ERROR`), dashboard counts + `successRate` (`completed / (completed + dead) * 100`, 1 decimal, `null` when 0 terminal jobs). | 1.75 h |
| P2-T03 | Implement event creation/query. Create `server/src/services/eventService.js`, update `JobEvent.js`, job controller/routes. | Create event in same short transaction (`JobEvent.create([doc], { session })`); list events owner-scoped sorted `{ createdAt: 1, _id: 1 }`. | 0.75 h |
| P2-T04 | Implement claim/worker skeleton. Create `server/src/workers/claimNextJob.js`, `workerLoop.js`, `worker.js`; update server scripts. | Sequential intra-worker claims per tick, `session.withTransaction()` for cross-worker contention, `startedAt` set only when unset, worker ID, lock token, lease fields, bounded concurrency. | 2.0 h |
| P2-T05 | Implement handlers and processor. Create `server/src/jobs/registry.js`, three handler files, `server/src/workers/jobProcessor.js`, `server/src/utils/asyncHandler.js`. | Execute safe simulated handlers; persist completion/result/event and `$unset` lock fields + `lastError` with valid lock token. | 2.0 h |
| P2-T06 | Add critical vertical-slice tests. Create/update `server/tests/integration/jobsApi.test.js`, `workerClaim.test.js`, unit handler tests. | Create → claim → complete, DTO projection (`IT-JOB-09`), `413` envelope (`IT-JOB-04`), `sort` validation (`IT-JOB-06`), and event assertions. | 0.75 h |

### Acceptance criteria

- `POST /api/jobs` returns quickly after persisting a queued job; it does not wait for handler execution.
- Worker runs as a separate process and claims due jobs using atomic update inside a short `withTransaction()`.
- Two concurrent claim requests cannot both receive the same job as current owner.
- The worker invokes only a registry handler selected from the job type enum.
- Successful handler transitions job to `completed`, stores bounded result, sets `completedAt`, clears lock fields and `lastError`, and records `JOB_COMPLETED`.
- Job list/detail/event routes enforce user ownership and strip `lockToken` and `requestFingerprint`.
- `GET /api/jobs` enforces the four-value `sort` allowlist and returns `400 VALIDATION_ERROR` on invalid values.

### Tests

- Valid and invalid job create requests (plus `413` JSON envelope).
- User isolation, `sort` enum, and safe DTO projections for list/detail/events.
- One and two concurrent claimers.
- Successful handler stores result and event.
- Stale lock token cannot complete job.

### Demo / verification

```bash
npm run dev
# Second terminal:
npm run dev:worker
# Sign in via Postman, create GENERATE_REPORT, then:
curl -b cookies.txt http://localhost:5000/api/jobs
curl -b cookies.txt http://localhost:5000/api/jobs/<JOB_ID>
curl -b cookies.txt http://localhost:5000/api/jobs/<JOB_ID>/events
```

Expected: job moves from queued to active to completed; result is visible (`lockToken` is absent); events show creation, claim, completion. If the API/worker are not separate processes, this phase is not complete.

### Risks and fallback

- **Risk:** Multi-document transaction complexity. **Fallback:** Keep transactions short and never include handler execution; verify replica-set setup before debugging application code.
- **Risk:** Worker loop grows too complex. **Fallback:** Start with concurrency 1, prove lifecycle, then implement the configured slot count before P3.

### Definition of Done

- [ ] API persists jobs and returns without awaiting execution.
- [ ] Independent worker executes all three safe handlers.
- [ ] Atomic claim test passes.
- [ ] Job events and result can be inspected through APIs.

## 7. P3 — Queue reliability

**Goal:** Implement retries, DLQ, lease recovery, manual retry, idempotency, priority and scheduling.  
**Why now:** The basic execution path is stable; reliability mechanisms can be added and tested against it.

### Prerequisites

- P2 complete; completed jobs are persisted and events work.

### Tasks

| Task ID | Description and exact files/modules | Key outputs | Estimate |
|---|---|---|---|
| P3-T01 | Implement retry policy and failure transitions. Create `server/src/utils/backoff.js`; update `jobProcessor.js`, `jobService.js`, `Job.js`, `JobEvent.js`. | Capped exponential delay; `attemptsMade` semantics; retry/dead transition transaction with `JOB_FAILED` + `RETRY_SCHEDULED`/`JOB_MOVED_TO_DLQ`. | 1.5 h |
| P3-T02 | Implement heartbeat, lease recovery, and shutdown. Create `heartbeat.js`, `leaseRecovery.js`, `shutdown.js`; update `workerLoop.js`, `jobProcessor.js`. | Lease extension, independent `LEASE_RECOVERY_INTERVAL_MS` sweep (decoupled from claim slots), stale-token protection, `finally` timer cleanup, lock-loss vs. timeout `AbortSignal` guard, `WORKER_SHUTDOWN_GRACE_MS` shutdown. | 2.0 h |
| P3-T03 | Implement idempotency with fingerprint check. Create `server/src/utils/requestFingerprint.js`; update Job schema/index and `jobService.js`. | Unique per-user key; canonical SHA-256 `requestFingerprint` (excluding defaulted `runAt`); matching key returns `200` existing job; mismatch returns `409 IDEMPOTENCY_CONFLICT`. | 1.0 h |
| P3-T04 | Implement DLQ query and manual retry. Update `jobService.js`, `jobController.js`, `jobRoutes.js`, event service. | `GET /api/jobs?status=dead`; empty-body `POST /api/jobs/:jobId/retry`; new generation, auto-reset `payload.failUntilAttempt = 0` if present, `$unset` `startedAt`/`result`/`lastError`/lock fields, preserve `requestFingerprint` and prior events. | 1.25 h |
| P3-T05 | Implement priority and scheduling. Update `jobSchemas.js`, `Job.js`, `claimNextJob.js`, list filters. | Priority 1–5; `runAt`; future jobs remain queued; stable selection order; run `explain("executionStats")` on claim index with future-scheduled fixtures. | 0.75 h |
| P3-T06 | Add deterministic reliability tests. Create/update `backoff.test.js`, `requestFingerprint.test.js`, `retryAndDlq.test.js`, `leaseRecovery.test.js`. | Fake-clock tests for retry schedule, exhausted attempts, recovery under full worker slots, timeout/lock-loss abort, manual retry (`failUntilAttempt` reset), and idempotency key/conflict tests. | 0.5 h |

### Acceptance criteria

- `maxAttempts` includes initial execution; three attempts means three claims, not four.
- Backoff follows `min(backoffMs * 2^(attempt-1), 60000)`.
- Jobs with future `runAt` cannot be claimed early.
- After attempts exhaust, job status is dead and a DLQ event is present.
- Manual retry is allowed only for dead jobs via empty-body `POST /retry`, increments generation, resets `attemptsMade`, auto-resets `payload.failUntilAttempt` to `0`, clears `startedAt`/`result`/`lastError`/lock fields, and preserves old events and `requestFingerprint`.
- Expired active leases recover via independent sweep even if claim slots are full; stale worker tokens cannot write completion/failure.
- Duplicate idempotency key returns `200` on matching `requestFingerprint` (excluding defaulted `runAt`) and `409 IDEMPOTENCY_CONFLICT` on mismatch.

### Tests

- Backoff boundaries/cap and `requestFingerprint` unit tests.
- Fail-then-succeed lifecycle (confirming `lastError` cleared on success).
- Always-fail lifecycle to dead.
- Manual retry generation/history and `failUntilAttempt` auto-reset.
- Lease expiry with attempts remaining/exhausted (including full-slot worker).
- Heartbeat, timeout (`IT-REL-09`), and stale token (`IT-REL-07`).
- Duplicate idempotency key match (`200`), mismatch (`409`), and per-user scope.
- Scheduled job not claimed before due time.

### Demo / verification

```bash
npm run dev
npm run dev:worker
# Create one job with failUntilAttempt=1 and maxAttempts=3.
# Observe failure -> RETRY_SCHEDULED -> successful completion.
# Create one with failUntilAttempt=5 and maxAttempts=2.
# Observe status dead, then call:
curl -b cookies.txt -X POST http://localhost:5000/api/jobs/<JOB_ID>/retry
```

Expected: first job completes on second attempt; second becomes dead after two claims; manual retry starts generation 1 (with `failUntilAttempt` reset to `0`) and completes while all generation 0 events remain.

### Risks and fallback

- **Risk:** Lease race conditions. **Fallback:** Reduce worker concurrency to 1 for demonstration but retain the two-claimer test; never remove lock-token comparison.
- **Risk:** Scheduling/priority consumes time. **Fallback:** Keep `runAt` and default priority fields but defer advanced fairness; preserve core retry/DLQ and lease recovery.

### Definition of Done

- [ ] Automatic retry and DLQ state transitions work.
- [ ] Manual retry preserves history/new generation and resets `failUntilAttempt`.
- [ ] Lease recovery and stale-token tests pass.
- [ ] Idempotency (`200` replay + `409` conflict), priority, and due-time scheduling are verified.

## 8. P4 — Frontend MVP + demo seed

**Goal:** Complete the primary browser workflows with accessible, responsive screens using native `<dialog>` and `<select>` controls, plus `seedDemo.js`.  
**Why now:** Backend contracts and state transitions are stable enough to consume without UI rewrites.

### Prerequisites

- P1–P3 complete; API routes are stable.

### Tasks

| Task ID | Description and exact files/modules | Key outputs | Estimate |
|---|---|---|---|
| P4-T01 | Add providers, routes and shell. Create `client/src/app/App.jsx`, `queryClient.js`, `routes.jsx`, `components/layout/AppShell.jsx`, `Sidebar.jsx`, `Topbar.jsx`. | Protected routes (`/dashboard`, `/jobs`, `/jobs/:jobId`, `/dead-letters`) and `AccountMenu` in `Topbar` (no `/account/` route or Topbar Search). | 1.0 h |
| P4-T02 | Build auth UI. Create `features/auth/authApi.js`, `AuthProvider.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`; `lib/apiClient.js`. | Cookie session flow (10–72 char + 2-class password rule) and safe error messages. | 1.0 h |
| P4-T03 | Build Jobs page and create dialog. Create `features/jobs/jobsApi.js`, `JobsPage.jsx`, `CreateJobDialog.jsx`, `components/jobs/JobTable.jsx`, `JobCard.jsx`, `JobFilters.jsx`, badges. | List/filter/paginate/create flow using native `<dialog>` (`showModal()`, focus management, Escape-to-close) and native `<select>`, with `datetime-local` converted to UTC ISO. | 1.75 h |
| P4-T04 | Build job details and timeline. Create `JobDetailsPage.jsx`, `components/jobs/EventTimeline.jsx`, `PayloadViewer.jsx`, `RetryConfirmationDialog.jsx`. | Live status polling, payload/result/error/events, native `<dialog>` retry confirmation only for dead job. | 1.25 h |
| P4-T05 | Build dashboard and DLQ. Create `features/dashboard/dashboardApi.js`, `DashboardPage.jsx`, `StatCard.jsx`, `DLQPage.jsx`. | Queue counts + `successRate` summary (showing `"—"` when `null`; no Recharts charts), recent jobs, dead-job list. | 1.25 h |
| P4-T06 | Apply responsive/accessibility states and UI tests. Update `styles/index.css`, `components/ui/*`, `client/src/test/setup.js`. | Empty/loading/error states; native `<dialog>` focus trap and Escape handling; contrast; responsive behaviour. | 0.75 h |
| P4-T07 | Implement demo seed script. Create `server/scripts/seedDemo.js`. | Idempotent synthetic demo jobs (`--reset-demo` guard, non-production URI check) for UI QA and 1k-job smoke testing. | 0.5 h |

### Acceptance criteria

- User can register/login, create a job, see status update, inspect events, and retry a dead job without Postman.
- Dashboard shows counts and `successRate` from real API data (`"—"` when `null`); no hard-coded sample statistics.
- Native `<dialog>` modals (`CreateJobDialog`, `RetryConfirmationDialog`) use `showModal()`, move focus into the dialog on open, restore focus to the trigger button on close, and close cleanly on `Escape` (except while a submit request is in flight).
- Polling pauses or reduces when page is hidden/unmounted.
- API errors are human-readable and never expose stack traces.
- Status badges include visible text.
- At 360 px viewport, primary actions and forms remain usable.

### Tests

- Auth pages submit and display errors.
- Create job validates type-specific fields, tests `<dialog>` focus/Escape behavior, converts local date-time to UTC ISO, and sends API request.
- Job filters update query state.
- Timeline sorts/labels events.
- DLQ retry confirmation invokes correct API.
- Dashboard loading/empty/error/`successRate === null` states render.

### Demo / verification

```bash
npm run dev
npm run dev:worker
# Optional: npm run seed:demo
# Browser: register -> Dashboard -> Create Job -> Jobs -> Job Details.
# Create one deterministic failure job and verify the DLQ screen and manual retry.
npm test
npm run build
```

Expected: all primary product workflows can be demonstrated in the browser; build exits 0.

### Risks and fallback

- **Risk:** Styling consumes too much time. **Fallback:** Keep a consistent dark design with a small native-HTML component set; prioritize form usability, table, timeline, and clear status over decorative visuals.
- **Risk:** UI polling generates duplicate requests. **Fallback:** Centralize query keys and refetch intervals; use TanStack Query only.

### Definition of Done

- [ ] Login/register and protected shell work.
- [ ] Dashboard, Jobs, Details, and DLQ display live API data.
- [ ] Create and manual retry actions work via accessible native `<dialog>`s.
- [ ] `seedDemo.js` works safely on non-production DB.
- [ ] Loading/empty/error states exist.
- [ ] Mobile and keyboard smoke checks pass.

## 9. P5 — Testing and hardening

**Goal:** Prove critical correctness/security paths and make the project reproducible.  
**Why now:** The full workflow exists; this phase closes the highest-risk gaps before submission.

### Prerequisites

- P1–P4 complete.

### Tasks

| Task ID | Description and exact files/modules | Key outputs | Estimate |
|---|---|---|---|
| P5-T01 | Complete pure unit tests. Create/update `server/tests/unit/backoff.test.js`, `handlerSchemas.test.js`, `jobState.test.js`, `requestFingerprint.test.js`, plus client tests. | Deterministic logic coverage. | 1.0 h |
| P5-T02 | Complete worker integration tests. Update `workerClaim.test.js`, `retryAndDlq.test.js`, `leaseRecovery.test.js`; `tests/setup/*`. | Concurrency, retries, independent lease recovery, timeout/lock-loss abort (`IT-REL-09`), stale lock tests. | 1.75 h |
| P5-T03 | Complete API/auth integration tests. Update `auth.test.js`, `jobsApi.test.js`. | Owner isolation, DTO projections (`IT-JOB-09`), `sort` validation, `413`/`429` JSON envelopes, rate limit, idempotency `200`/`409`. | 1.0 h |
| P5-T04 | Complete UI component flow tests and browser smoke verification (later automated by Playwright E2E in P7a). Create/update `client/src/features/*/*.test.jsx`. | Login/create/details/DLQ UI component coverage + Smoke-01/Smoke-02 verification. | 1.0 h |
| P5-T05 | Security/performance/QA pass. Update `docs/TESTING_AND_QA.md` with actual results; fix `server/src/middleware/*`, query/indexes, `client/src/*` only as needed. | `npm audit` review, manual QA, `explain("executionStats")` check, 1k-job/10-client smoke results via `seedDemo.js`. | 1.25 h |

### Acceptance criteria

- Critical tests from `TESTING_AND_QA.md` pass.
- No known cross-user read/write vulnerability.
- No duplicate current claim appears in concurrency test.
- Retry, DLQ, lease recovery and stale lock tests are deterministic.
- `npm run lint`, `npm test`, `npm run build` pass from clean install.
- Any missed test is explicitly documented; do not mark unrun tests as passed.

### Tests

All test matrix IDs in `TESTING_AND_QA.md` relevant to the MVP. Prioritize IT-AUTH-06/07, IT-JOB-05/06/09, IT-WRK-02/08, IT-REL-01/02/03/05/06/07/09.

### Demo / verification

```bash
npm ci
npm run lint
npm test
RATE_LIMIT_ENABLED=false npm run test:integration
npm run build
npm audit --omit=dev
```

Expected: all implemented checks exit 0; audit findings reviewed and recorded. Save actual test counts and coverage report if available.

### Risks and fallback

- **Risk:** Coverage target becomes a distraction. **Fallback:** Test all critical state/security paths first; report actual coverage honestly.

### Definition of Done

- [ ] Critical unit and integration tests pass.
- [ ] Owner isolation, concurrency, retry, DLQ and lease recovery verified.
- [ ] Lint/test/build clean from fresh install.
- [ ] Known limitations documented.

## 10. P6 — Local packaging and submission

**Goal:** Produce a public repository, clear clean-clone setup instructions, truthful Code0 evidence, and a reproducible local live-demo recording.  
**Why last:** Packaging should validate a verified application, not become the environment in which core logic is debugged for the first time.

### Prerequisites

- P0–P5 complete; Docker `rs0` local verification passes.

### Tasks

| Task ID | Description and exact files/modules | Key outputs | Estimate |
|---|---|---|---|
| P6-T01 | Verify local production-build runtime. Test `npm run build` followed by `npm run start -w server` serving `client/dist` via Express 5 `/{*splat}` alongside `npm run worker -w server`. | Reproducible local production-mode run using `docker-compose.yml` (`rs0`). | 0.75 h |
| P6-T02 | Document rollback and clean-clone verification. Confirm `.env.example`, Git ignore rules, no leaked secrets, and rollback steps (previous commit + additive `migrate.js`). | Verified clean-clone setup instructions. | 0.25 h |
| P6-T03 | Complete submission docs and local live-demo recording. Create/update root `README.md`, `docs/code0-development-log.md`, screenshots in `docs/assets/`, and screen recording. | Installation, commands, architecture, tests, limitations, screenshots, local live-demo recording, 3–5 Code0 activities. | 1.5 h |

### Acceptance criteria

- Public GitHub repo has no secrets or personal data.
- README supports a clean local clone and run (`docker compose up -d` + `rs.initiate(...)` + `npm ci`).
- Local live demonstration and recording show API, separate worker, React UI, and actual MongoDB state across one successful job and one failed-to-DLQ/manual-retry lifecycle.
- Code0 section reports real tasks, prompts, generated assistance, independent verification, and outcomes.

### Tests

Run the full P5 command sequence on a clean checkout, plus the local `npm run start -w server` + `npm run worker -w server` health and job lifecycle check.

### Demo / verification

```bash
# From a clean clone
docker compose up -d
docker compose exec mongo mongosh --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })"
npm ci
cp .env.example .env
# Fill local JWT_SECRET, then:
npm run dev
npm run dev:worker
npm test
npm run test:integration
npm run lint
npm run build
```

Expected: clean setup instructions work and all checks exit 0.

### Risks and fallback

- **Risk:** Clean clone fails due to missing env var or `rs.initiate` step. **Fallback:** Test the exact README commands in a fresh directory before submission.

### Definition of Done

- [ ] Public repository and README complete.
- [ ] Local live-demo screen recording and screenshots show actual application behaviour.
- [ ] Code0 activity log has 3–5 truthful entries.
- [ ] Final source has no secrets and all required commands pass.

## 11. P7 — Post-MVP backlog (not part of the 72-hour build)

| Backlog ID | Feature | Why Later |
|---|---|---|
| L-001 | SSE/WebSocket live updates | Polling is sufficient for assessment. |
| L-002 | Real email/report/image integrations | Requires credentials, idempotent external side effects and integration tests. |
| L-003 | Queue cancellation and pause/resume | Adds additional transitions and race handling. |
| L-004 | Retention/archiving | **Implemented in P7b** (`retentionService.js`, partial retention indexes via `migrate.js`, worker timer, `npm run retention`). |
| L-005 | Organisation/team roles | Expands authorization model and UI scope. |
| L-006 | Per-type concurrency, priority aging, fairness | Advanced scheduling requires measured workload. |
| L-007 | Prometheus metrics, OpenTelemetry, Grafana | **Prometheus worker `/metrics` and provisioned Grafana dashboard implemented** (`workerMetrics.js`, `metricsServer.js`, `observability/`, Compose `observability` profile); OpenTelemetry tracing remains Future Work. |
| L-008 | Redis/BullMQ comparison adapter | Useful future benchmark, not required in a MongoDB-based assignment. |
| L-009 | Public SDK and webhook callbacks | Productization work outside assessment. |
| L-010 | Recharts visualizations beyond four status `StatCard`s | Cut from MVP to protect 72-hour scope; counts + recent jobs satisfy US-008. |
| L-011 | Playwright browser E2E test suite | **Implemented in P7a** (`client/e2e/queuelens.spec.js`, `client/playwright.config.js`, CI E2E job). |
| L-012 | Global Topbar job search & server-side text search | Cut from MVP; status/type/priority filters + pagination satisfy US-003. |
| L-013 | Dedicated `/account/` profile management route | Cut from MVP; `AccountMenu` in `Topbar` handles user display and sign-out. |
| L-014 | Cloud hosting (Render Web Service + Background Worker, `render.yaml`, MongoDB Atlas) | Deferred from MVP to avoid paid worker hosting; local live demo + recording proves the architecture. |
| L-015 | Radix UI / `shadcn` component library migration | MVP uses native `<dialog>` and `<select>` to keep dependencies minimal. |

## 12. Dependency graph

```mermaid
flowchart TD
    P0[P0 Setup] --> P1[P1 Models and Auth]
    P1 --> P2[P2 Core Job Vertical Slice]
    P2 --> P3[P3 Queue Reliability]
    P1 --> P4[P4 Frontend MVP + Seed]
    P3 --> P4
    P4 --> P5[P5 Testing and Hardening]
    P5 --> P6[P6 Local Packaging and Submission]
    P6 --> P7[P7 Later Backlog]
```

## 13. Timeline table

This is a suggested sequence within a 72-hour deadline window. The estimates are focused work hours and should not be interpreted as continuous work without breaks.

| Deadline window | Focus | Exit condition |
|---|---|---|
| H0–H4 | P0 setup | Docker `rs0` MongoDB, ESLint, and API/client/worker skeletons ready. |
| H4–H9 | P1 auth/data | Register/login and models/indexes work. |
| H9–H17 | P2 vertical slice | Job create → worker → complete works. |
| H17–H24 | P3 reliability | Retry/DLQ/lease/idempotency tests pass. |
| H24–H31.5 | P4 frontend + seed | Main browser workflow and `seedDemo.js` work. |
| H31.5–H37.5 | P5 QA | Critical tests, security and manual verification. |
| H37.5–H40 | P6 packaging/demo | Public repo, README, and local live-demo recording ready. |
| H40–H72 | Contingency and submission | Fix integration issues, capture demo, final review, submit before deadline. |

## 14. Cut line — what to drop first if time runs out

*(Cloud/Render hosting, Recharts, Radix UI, global search, `/account/`, and the unimplemented `L-*` items in §11 remain deferred to Future Work; Playwright E2E `L-011`, retention `L-004`, and Prometheus worker metrics `L-007` were implemented in P7a–P7c.)*

| Priority to cut | Feature/task | Keep instead |
|---:|---|---|
| 1 | Advanced filtering or JSON export | Status/type/priority filters and pagination. |
| 2 | `seedDemo.js` polish (`P4-T07`) | Ability to create jobs manually through UI. |
| Never cut | Worker is separate; jobs persist; atomic claim; retry/DLQ; ownership checks; core tests; honest docs; Code0 evidence; local live-demo recording | These prove the product works and the assignment requirements are met. |

---

## 15. UI Overhaul Track (`UI-1` to `UI-4`)

Separate frontend-only redesign track following completion of `P0`–`P7`; does **not** renumber backend phases or `L-*` backlog items, and does not alter API contracts, Mongoose models, auth rules, or TanStack Query keys/polling intervals.

| Phase | Branch | Focus | Status |
|---|---|---|---|
| **UI-1** | `feat/ui-1-foundation` | Design tokens (`tokens.css` Light + Dark + System), self-hosted Latin Inter & JetBrains Mono fonts, non-flashing theme engine + 3-state `ThemeToggle`, `MotionConfig`/`LazyMotion` + CSS `@starting-style` `<dialog>`, single `JOB_STATUS_MAP`, shared UI primitives (`Button`, `IconButton`, `Input`, `Textarea`, `Select`, `FormField`, `Panel`, `Table`, `Skeleton`, `EmptyState`, `ErrorState`, `InlineAlert`, `ToastProvider`, `ModalDialog`, `ConfirmDialog`), collapsible `Sidebar` / `Topbar` user disclosure, and dev-only `/__ui` route. | **Complete** |
| **UI-2** | `feat/ui-2-app-pages` | App pages restyle (`Dashboard`, `Jobs`, `JobDetails`, `DLQ`, `CreateJobDialog`), responsive card stacks `<640px`, relative timestamps, and polling-safe list/number motion. | **Complete** |
| **UI-3** | `feat/ui-3-auth-landing` | Split auth pages, lazy-loaded public `/` landing page + client-side lifecycle simulation, static SEO/OG meta, brand favicon, and 404 page. | **Complete** |
| **UI-4** | `feat/ui-4-audit-polish` | Full contrast audit, reduced-motion & keyboard verification, Lighthouse check, bundle delta report, expanded Playwright UI assertions, and multi-theme/breakpoint screenshots in `docs/ui/screenshots/`. | **Complete** |
