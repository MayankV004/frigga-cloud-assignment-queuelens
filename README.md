# QueueLens — Background Job Processing & Monitoring Platform

QueueLens is a full-stack MERN (MongoDB, Express 5, React 19, Node.js 26) background job processing and observability platform. An HTTP API accepts authenticated job submissions into MongoDB, while a separate worker process atomically claims due jobs, extends leases via heartbeats, retries transient failures with capped exponential backoff, moves exhausted jobs to a Dead Letter Queue (DLQ), and records an immutable audit timeline (`JobEvent`).

---

## Architecture at a glance

```text
React SPA (Vite / Express static)
        │  HttpOnly SameSite=Lax JWT cookie + Origin check
        ▼
Express 5 API (server/src/server.js)
        │  Mongoose transactions + Zod validation
        ▼
MongoDB 8 Single-Node Replica Set (rs0)
   ├── users
   ├── jobs
   └── jobevents
        ▲
        │  Atomic claim (findOneAndUpdate + transaction), lease heartbeat,
        │  independent LeaseRecovery pass, capped exponential retry / DLQ
Separate Worker Process (server/src/workers/worker.js)
```

### Key guarantees & MVP boundaries

- **Separate worker process:** Jobs never execute inside Express request handlers; API and worker run as independent processes.
- **Simulated allowlisted handlers:** Only `SEND_EMAIL`, `GENERATE_REPORT`, and `RESIZE_IMAGE` are accepted; no user-supplied code is executed and no real external emails or files are dispatched.
- **At-least-once execution:** Workers claim jobs via a transaction-guarded atomic transition (`queued` → `active`) with a unique `lockToken` and `lockedUntil` lease. Stale lock tokens cannot commit completions, failures, or heartbeats.
- **Per-user ownership & idempotency:** Every job and event query enforces `createdBy: req.user.id`. `Idempotency-Key` headers store a canonical `requestFingerprint` (excluding defaulted `runAt`), returning `200` on exact replay or `409 IDEMPOTENCY_CONFLICT` on parameter mismatch.
- **Manual DLQ retry:** Empty-body `POST /api/jobs/:jobId/retry` increments `retryGeneration`, resets `attemptsMade` to `0`, resets `payload.failUntilAttempt` to `0` if present, clears transient error/lock/result fields, and preserves prior execution events.
- **Public landing & UI overhaul (`UI-1`–`UI-4`):** Lazy-loaded warm-paper `/` overview page with a centered `Newsreader Variable` serif hero and borderless layout, matching split warm-paper auth pages (`/login`, `/register`), styled `404` route, custom `QueueLensMark` logo, 3-state `System` / `Light` / `Dark` capsule `ThemeToggle` + CSP-safe blocking `/theme-init.js`, self-hosted Latin variable fonts (`Inter Variable`, `Newsreader Variable`, `JetBrains Mono Variable`), `LazyMotion` polling-safe motion, collapsible desktop icon rail / accessible mobile drawer, dev-only `/__ui` primitive gallery, WCAG contrast script (`npm run audit:contrast -w client`), Lighthouse audit (`>= 96` Best Practices, `100` Accessibility, `>= 99` Performance), and multi-theme screenshots.

---

## Prerequisites

- **Node.js:** `>= 26.0.0` (matches `.nvmrc` = `26` and CI `node-version: 26`)
- **Docker & Docker Compose:** Required for MongoDB 8 single-node replica set (`rs0`), which enables multi-document transactions.

---

## Clean-clone setup & local development

```bash
# 1. Start MongoDB 8 with replica set rs0
docker compose up -d
docker compose exec mongo mongosh --quiet --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })"

# 2. Install workspace dependencies
npm ci

# 3. Create local environment file and replace JWT_SECRET (>= 32 chars)
cp .env.example .env

# 4. Initialize database indexes
npm run migrate -w server

# 5. (Optional) Seed demo user & 8 curated job fixtures
#    Credentials: demo@example.test / DemoPass!234
npm run seed:demo
```

Start the API + Vite frontend in one terminal and the background worker in a second terminal:

```bash
# Terminal 1: API (port 5000) + React dev server (port 5173)
npm run dev

# Terminal 2: Background worker process
npm run dev:worker
```

Open `http://localhost:5173` in your browser.

---

## Local production-build runtime

To verify the compiled React bundle served directly by Express 5 (`/{*splat}` SPA fallback):

```bash
npm run build

# Terminal 1: API serving client/dist at http://localhost:5000
NODE_ENV=production APP_ORIGIN=http://localhost:5000 COOKIE_SECURE=false npm run start -w server

# Terminal 2: Background worker
NODE_ENV=production npm run worker -w server
```

> **Note:** Setting `APP_ORIGIN=http://localhost:5000` matches the Origin sent by browsers when accessing the single-origin Express build locally, and `COOKIE_SECURE=false` allows session cookies over local `http://` (`COOKIE_SECURE=true` is tested for HTTPS deployments).

---

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Run Express API (`5000`) and Vite React dev server (`5173`) concurrently |
| `npm run dev:worker` | Start the independent Node background worker process |
| `npm run start -w server` | Start the Express API in production mode (serves `client/dist` when built) |
| `npm run worker -w server` | Start the worker process directly |
| `npm run migrate -w server` | Ensure MongoDB indexes (`User`, `Job`, `JobEvent`) are synced |
| `npm run retention` | Run one-shot bounded retention cleanup (`server/scripts/runRetention.js`) |
| `npm run seed:demo` | Idempotently seed `demo@example.test` with 8 fixtures (`--reset-demo`, `--count=N`) |
| `npm run lint` | Run ESLint 9 across all workspaces |
| `npm test` | Run server unit tests and client React Testing Library tests |
| `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration` | Run Express + Mongoose + Worker integration suite against Docker `rs0` |
| `npm run test:e2e` | Run Playwright browser E2E suite against `client/dist` + API + worker |
| `npm run build` | Build production React bundle into `client/dist` |
| `npm audit --omit=dev` | Audit production dependencies |

---

## Verification & UI walkthrough

Multi-theme (`light` / `dark`) and multi-viewport (`360 px` / `1440 px`) screenshots captured against the redesigned production build (`docs/ui/screenshots/`) and the local live-demo recording (`docs/assets/`):

| Screen | Light (`1440 px`) | Dark (`1440 px`) | Mobile (`360 px`) |
|---|---|---|---|
| Public Landing (`/`) | [landing-light-1440](./docs/ui/screenshots/landing-light-1440.png) | [landing-dark-1440](./docs/ui/screenshots/landing-dark-1440.png) | [light](./docs/ui/screenshots/landing-light-360.png) · [dark](./docs/ui/screenshots/landing-dark-360.png) |
| Sign In (`/login`) | [login-light-1440](./docs/ui/screenshots/login-light-1440.png) | [login-dark-1440](./docs/ui/screenshots/login-dark-1440.png) | [light](./docs/ui/screenshots/login-light-360.png) · [dark](./docs/ui/screenshots/login-dark-360.png) |
| Dashboard (`/dashboard`) | [dashboard-light-1440](./docs/ui/screenshots/dashboard-light-1440.png) | [dashboard-dark-1440](./docs/ui/screenshots/dashboard-dark-1440.png) | [light](./docs/ui/screenshots/dashboard-light-360.png) · [dark](./docs/ui/screenshots/dashboard-dark-360.png) |
| Jobs (`/jobs`) | [jobs-light-1440](./docs/ui/screenshots/jobs-light-1440.png) | [jobs-dark-1440](./docs/ui/screenshots/jobs-dark-1440.png) | [light](./docs/ui/screenshots/jobs-light-360.png) · [dark](./docs/ui/screenshots/jobs-dark-360.png) |
| Job Details (`/jobs/:jobId`) | [job-details-light-1440](./docs/ui/screenshots/job-details-light-1440.png) | [job-details-dark-1440](./docs/ui/screenshots/job-details-dark-1440.png) | [light](./docs/ui/screenshots/job-details-light-360.png) · [dark](./docs/ui/screenshots/job-details-dark-360.png) |
| Dead Letter Queue (`/dead-letters`) | [dlq-light-1440](./docs/ui/screenshots/dlq-light-1440.png) | [dlq-dark-1440](./docs/ui/screenshots/dlq-dark-1440.png) | [light](./docs/ui/screenshots/dlq-light-360.png) · [dark](./docs/ui/screenshots/dlq-dark-360.png) |

- End-to-end local walkthrough recording: [`docs/assets/queuelens-local-demo.mp4`](./docs/assets/queuelens-local-demo.mp4)
- Contrast audit (`npm run audit:contrast -w client`), Lighthouse audit (`99–100` Performance, `100` Accessibility, `96–100` Best Practices), and bundle deltas are recorded in [`docs/UI_DESIGN.md`](./docs/UI_DESIGN.md) §14; backend/integration benchmarks and CI verification remain in [`docs/TESTING_AND_QA.md`](./docs/TESTING_AND_QA.md).

---

## Rollback procedure

If a change must be rolled back locally or in CI:

1. Check out or revert to the last verified Git commit (`git checkout <commit>` or `git revert <commit>`).
2. Reinstall pinned dependencies (`npm ci`) and rebuild the client (`npm run build`).
3. Run `npm run migrate -w server` (additive index synchronization is idempotent; no destructive schema migrations exist in the MVP).
4. Re-run `npm run lint`, `npm test`, and `npm run test:integration` against `rs0` before restarting API and worker processes.

---

## Testing

Run all lint, unit, UI, integration, and browser E2E checks locally against Docker `rs0` MongoDB:

```bash
# 1. Lint and unit/UI tests
npm run lint
npm test

# 2. Backend integration suite (requires Docker mongo:8 rs0)
RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration

# 3. Build production client bundle and run Playwright E2E locally (first-time browser install)
npx --workspace=client playwright install chromium
npm run build
npm run test:e2e
```

Playwright launches its own isolated production API and worker on `E2E_PORT=5055` (`[DEFAULT ASSUMED]`) against `queuelens_e2e` (`[DEFAULT ASSUMED]`) with `RATE_LIMIT_ENABLED=false`, creates a fresh `e2e-*@example.test` user per test, and cleans up test documents automatically after each case.

---

## Data retention

QueueLens bounds database growth via a **transactional batched cleanup service** (`server/src/services/retentionService.js`) backed by partial indexes synced by `npm run migrate -w server`:

- **Completed jobs:** Removed `30` days after `completedAt` (`RETENTION_COMPLETED_DAYS=30` `[DEFAULT ASSUMED]`).
- **Dead jobs:** Removed `90` days after `deadAt` (falling back to `updatedAt` for older records; `RETENTION_DEAD_DAYS=90` `[DEFAULT ASSUMED]`).
- **No orphaned `JobEvent`s:** Matching `JobEvent` documents are deleted in the same MongoDB transaction as their terminal `Job` documents across bounded batches (`RETENTION_BATCH_SIZE=100`, `RETENTION_BATCH_PAUSE_MS=50` `[DEFAULT ASSUMED]`). `queued` and `active` jobs are never deleted.
- **Idempotency key expiration:** `idempotencyKey` and `requestFingerprint` are unset after `24` hours (`RETENTION_IDEMPOTENCY_HOURS=24` `[DEFAULT ASSUMED]`) without deleting any live or recent job.

Retention runs periodically inside the worker (`RETENTION_INTERVAL_MS=3600000` `[DEFAULT ASSUMED]`) and can be triggered manually with `npm run retention`.

---

## Metrics

Because the worker runs in its own OS process separate from the Express API, worker telemetry is exposed on an **isolated internal loopback HTTP server** (`METRICS_HOST=127.0.0.1`, `METRICS_PORT=9101` `[DEFAULT ASSUMED]`) rather than on the public Express API (`port 5000`).

- **Auth required:** Requests require `Authorization: Bearer <METRICS_AUTH_TOKEN>` (validated with `crypto.timingSafeEqual`; missing or invalid tokens return `401`). `.env.example` configures `METRICS_ENABLED=true` with a local token placeholder, while `parseEnv()` defaults `METRICS_ENABLED=false` when omitted so unconfigured test environments remain decoupled; enabling it requires a token of at least 16 characters.
- **Exposed metrics:** `queuelens_job_claim_duration_seconds`, `queuelens_job_handler_duration_seconds`, `queuelens_job_retries_total`, `queuelens_job_dlq_total`, `queuelens_lease_recoveries_total`, and `queuelens_queue_depth` (computed per status via index-covered `COUNT_SCAN`, `totalDocsExamined: 0`).
- **Safe label allowlist:** Only `type`, `status`, `outcome`, and bounded `worker_id` buckets (`bucket-0`..`bucket-7`) are permitted; high-cardinality IDs (`jobId`, `userId`, `lockToken`) are never used as labels.

```bash
curl -H "Authorization: Bearer $METRICS_AUTH_TOKEN" http://127.0.0.1:9101/metrics
```

### Grafana dashboard (live visualization)

QueueLens includes an optional Docker Compose `observability` profile ([`docker-compose.yml`](./docker-compose.yml) + [`observability/`](./observability/)) that runs Prometheus (`:9090`) and Grafana (`:3001`) with a pre-provisioned **`QueueLens — Worker & Queue Telemetry`** dashboard (`5s` auto-refresh):

1. In `.env`, ensure metrics are enabled and reachable from Docker Prometheus:
   ```dotenv
   METRICS_ENABLED=true
   METRICS_HOST=0.0.0.0
   METRICS_PORT=9101
   METRICS_AUTH_TOKEN=replace-with-local-metrics-token
   ```
2. Start the worker on host (`npm run dev:worker`) and boot Prometheus + Grafana:
   ```bash
   docker compose --profile observability up -d
   ```
3. Open **http://localhost:3001** (default credentials `admin` / `admin`, configurable via `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`) → **Dashboards → QueueLens → QueueLens — Worker & Queue Telemetry**.
4. Stop the observability containers anytime with `docker compose --profile observability stop prometheus grafana` (or `down` without `-v`).

---

## Engineering documentation & changelog

- [`docs/PRD.md`](./docs/PRD.md) — Requirements and scope boundaries
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System design, REST DTO contracts, state machine, ADRs
- [`docs/TECH_STACK.md`](./docs/TECH_STACK.md) — Runtime/library choices and policy
- [`docs/UI_DESIGN.md`](./docs/UI_DESIGN.md) — UI routes, visual tokens, and accessibility rules
- [`docs/FOLDER_STRUCTURE.md`](./docs/FOLDER_STRUCTURE.md) — Workspace tree, module boundaries, env vars, and scripts
- [`docs/TESTING_AND_QA.md`](./docs/TESTING_AND_QA.md) — Test matrix, security checks, and measured results
- [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md) — Phased plan (`P0`–`P6`) and Post-MVP backlog (`P7`)
- [`docs/explain/`](./docs/explain/) — Architecture explain-back notes (`L-004`, `L-007`, `L-011`)
- [`docs/code0-development-log.md`](./docs/code0-development-log.md) — AI-assisted engineering log and independent verification record
- [`docs/code0-evidence/`](./docs/code0-evidence/) — Detailed audit reports (architecture, security, reliability, frontend, maintainability)
- [`CHANGELOG.md`](./CHANGELOG.md) — Versioned change history across P0–P7c

---

## AI-Assisted Development & Engineering Practices

QueueLens was built and audited using a structured AI-assisted engineering workflow with mandatory independent verification at every step:

- **Tools used:** **Antigravity (Gemini 4 Hydrogen)** was used for both initial phased implementation (`P0`–`P7c`, `UI-1`–`UI-4`) and the five engineering audit activities on branch `code0-audit`. (The Code0 VS Code extension was not invoked; audit evidence is stored in [`docs/code0-evidence/`](./docs/code0-evidence/) and [`docs/code0-development-log.md`](./docs/code0-development-log.md) per the repository's assessment structure.)
- **AI-assisted development workflow:** Each activity followed a strict inspect → hypothesize → minimal-diff → independent-verify loop. Existing architecture, REST DTO contracts, and working behavior were preserved, and all findings were grounded in inspected source files rather than unverified assumptions.
- **Independent verification approach:** Every code change and audit claim was verified directly against the repository by running ESLint 9, Vitest unit and React Testing Library suites, Supertest + Mongoose integration suites against a live Docker MongoDB 8 replica set (`rs0`), Vite production builds, and Playwright end-to-end tests.

| Activity | Scope & Key Outcomes | Tool Used | Detailed Report |
|---|---|---|---|
| **1. Architecture Analysis** | Traced full job lifecycle (`CreateJobDialog` → Express → MongoDB `rs0` transaction → worker claim/execution/retry/DLQ → UI polling), verified feature-to-file map and Mermaid sequence diagram | Antigravity | [`architecture-review.md`](./docs/code0-evidence/architecture-review.md) |
| **2. Security Audit** | Audited auth, cookies, CSRF/Origin, ownership, Zod, injection, rate limiting, logging, and `/metrics`; fixed `Set-Cookie`/token log redaction, `Referer` origin fallback, and JWT `sub` ObjectId validation + 3 regression tests | Antigravity | [`security-audit.md`](./docs/code0-evidence/security-audit.md) |
| **3. Worker Reliability** | Audited atomic claiming, lock-token CAS, heartbeat, lease recovery, backoff, DLQ, manual retry, and idempotency; added 5 integration tests for concurrent idempotency, concurrent retry, capped backoff, heartbeat renewal, and stale-lock failure | Antigravity | [`reliability-testing.md`](./docs/code0-evidence/reliability-testing.md) |
| **4. Frontend Quality** | Audited `CreateJobDialog`, `ModalDialog`, `JobDetailsPage`, and auth forms; added pending-submit guard, strict integer validation, type-error reset, API `details` formatting, modal scroll bounds, tablist Arrow-key nav, and expanded RTL tests | Antigravity | [`frontend-review.md`](./docs/code0-evidence/frontend-review.md) |
| **5. Code Quality Review** | Audited duplication, query hydration, separation of concerns, error shaping, and dead code; extracted `runInTransaction`, `findExistingIdempotentMatch`, and shared `validators.js` helpers | Antigravity | [`maintainability-review.md`](./docs/code0-evidence/maintainability-review.md) |

### Testing Evidence (Post-Audit Verification)

- `npm run lint` — **PASS** (`eslint .`)
- `npm test` — **PASS** (`27` server unit tests across `8` files + `26` client React Testing Library tests across `13` files)
- `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration` — **PASS** (`51` integration tests across `8` files against MongoDB 8 `rs0`)
- `npm run build` — **PASS** (`vite build`)
- `npm run test:e2e` — **PASS** (`10` Playwright E2E tests in `38.3s`)

---

## Future Work

Backlog items from [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md) §11 not built in the current scope:

- **`L-001`:** SSE / WebSocket live updates (polling is used currently).
- **`L-002`:** Real email, report, and image external integrations (handlers simulate work locally).
- **`L-003`:** Queue cancellation and pause/resume controls.
- **`L-005`:** Organisation and team role-based access control.
- **`L-006`:** Per-type concurrency caps, priority aging, and multi-tenant fairness.
- **`L-007` (deferred portion):** OpenTelemetry distributed tracing (Prometheus worker `/metrics` endpoint and provisioned Grafana dashboard are implemented).
- **`L-008`:** Redis / BullMQ comparison adapter.
- **`L-009`:** Public SDK and outbound webhook callbacks.
- **`L-010`:** Recharts time-series dashboard visualizations beyond status `StatCard`s.
- **`L-012`:** Global Topbar job search and server-side text search.
- **`L-013`:** Dedicated `/account/` profile management route.
- **`L-014`:** Cloud hosting (`render.yaml`, Render Web Service + Background Worker, MongoDB Atlas).
- **`L-015`:** Radix UI / `shadcn` component library migration (currently native HTML `<dialog>` + `<select>`).
- **UI Overhaul Future Work (explicitly out of scope):** Command palette, telemetry charts beyond reserved `--chart-1..6` tokens (`L-010`), customizable dashboards, SSE live indicators (`L-001`), i18n, and new backend sparkline endpoints.
- **Coverage tooling:** Installing `@vitest/coverage-v8` if line-coverage percentages are desired in CI.
