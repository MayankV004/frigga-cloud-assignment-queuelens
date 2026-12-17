# QueueLens — Background Job Processing & Monitoring Platform

QueueLens is a full-stack MERN (MongoDB, Express 5, React 19, Node.js 26) background job processing and observability platform. An authenticated Express 5 API enqueues validated jobs into a MongoDB 8 replica set inside ACID transactions, while a separate Node.js worker process atomically claims due jobs, renews leases via heartbeats, retries transient failures with capped exponential backoff, routes exhausted jobs to a Dead Letter Queue (DLQ), and records an immutable `JobEvent` audit timeline.

---

## Features & Functionality

- **Authenticated Job Enqueue & Allowlisted Handlers:** Supports `SEND_EMAIL`, `GENERATE_REPORT`, and `RESIZE_IMAGE` simulated handlers with strict Zod schema validation, 16 KiB payload caps, priority levels (`1–5`), scheduled `runAt` timestamps, and per-user `createdBy` data isolation.
- **Idempotent Submissions:** Optional `Idempotency-Key` headers compute a canonical SHA-256 `requestFingerprint` (excluding defaulted `runAt`) backed by a unique partial index—returning `200` on exact replay or `409 IDEMPOTENCY_CONFLICT` on parameter mismatch.
- **Atomic Worker Claiming & Lease Heartbeats:** Separate worker process claims due jobs (`status: 'queued'`, `runAt <= now`) ordered by `{ priority: -1, createdAt: 1 }` inside MongoDB transactions using a unique `lockToken` and `lockedUntil` lease, renewing leases via periodic heartbeats and rejecting stale lock tokens via compare-and-swap (CAS).
- **Crash Lease Recovery, Capped Exponential Backoff & DLQ:** An independent `LeaseRecovery` sweep reclaims stalled `active` jobs from crashed workers regardless of claim-slot saturation. Failed attempts reschedule with `min(backoffMs * 2^(attempt - 1), maxBackoffMs)` or move to `dead` (DLQ) with manual replay (`POST /api/jobs/:jobId/retry`) that increments `retryGeneration` while preserving prior execution history.
- **Security Hardening:** `HttpOnly` `SameSite=Lax` JWT cookies (`jose`), `authVersion` token revocation on logout, `Origin` + `Referer` CSRF protection on unsafe methods, Helmet CSP headers, IP-based rate limiting, and Pino log redaction (`Set-Cookie`, `lockToken`, `MONGODB_URI`, `METRICS_AUTH_TOKEN`).
- **Bounded Data Retention & Worker Telemetry:** Transactional batched cleanup (`retentionService.js`) removes expired terminal jobs and matching `JobEvent`s (`30` days completed, `90` days dead) and unsets expired idempotency keys (`24` hours). An isolated loopback `/metrics` server (`prom-client`) exposes Prometheus histograms, counters, and index-covered queue-depth gauges with an optional pre-provisioned Grafana dashboard.
- **Responsive Multi-Theme UI:** Public landing overview (`/`), split auth views (`/login`, `/register`), live-polling dashboard (`/dashboard`), filterable jobs table (`/jobs`), tabbed job details & event timeline (`/jobs/:jobId`), Dead Letter Queue replay (`/dead-letters`), native `<dialog>` job creation modal, and a 3-state `System` / `Light` / `Dark` theme switcher (`theme-init.js` + self-hosted variable fonts).

---

## Technologies Used

| Layer | Technologies & Versions | Purpose |
|---|---|---|
| **Runtime & Tooling** | Node.js `>= 26.0.0`, npm workspaces, ESLint `9.39`, `concurrently` `9.2` | ESM runtime across `client/` and `server/`, flat-config linting, concurrent dev runner |
| **Frontend** | React `19.3`, Vite `8.4`, Tailwind CSS `4.3`, React Router `7.14`, TanStack Query `5.108`, Motion `15.0`, Lucide React `1.92`, Fontsource (`Inter`, `Newsreader`, `JetBrains Mono`) | Multi-route SPA, route-level lazy loading, polling & cache invalidation, accessible native `<dialog>`/`<select>`, `LazyMotion` transitions, self-hosted variable fonts |
| **Backend API** | Express `5.3`, Zod `4.6`, `jose` `6.3`, `bcryptjs` `3.0`, `cookie-parser` `1.4`, `helmet` `8.3`, `express-rate-limit` `8.7`, `pino` `10.4` / `pino-http` `11.0` | REST API, static SPA serving, schema validation, JWT session cookies, security headers, rate limiting, structured redacted logging |
| **Database** | MongoDB `8` (Docker single-node replica set `rs0`), Mongoose `9.13` | Multi-document ACID transactions, compound ESR & unique partial indexes |
| **Worker & Observability** | Node worker process, `prom-client` `15.1`, Prometheus & Grafana (Docker Compose `observability` profile) | Atomic job claiming, lease heartbeats, crash recovery, retention cleanup, isolated `/metrics` endpoint & dashboard |
| **Testing & Quality** | Vitest `4.1`, Supertest `7.3`, React Testing Library `16.3`, Playwright `1.66`, GitHub Actions | Unit tests, MongoDB `rs0` integration tests, component tests, browser E2E suite, contrast & responsive overflow audits |

---

## Application Architecture

```text
React 19 SPA (Vite dev server :5173 / Express static :5000)
        │  HttpOnly SameSite=Lax JWT cookie + Origin/Referer check
        ▼
Express 5 API (server/src/server.js → app.js)
        │  Helmet, Pino redaction, rateLimiters, Zod validation, Mongoose transactions
        ▼
MongoDB 8 Single-Node Replica Set (rs0)
   ├── users       (email unique index, authVersion revocation)
   ├── jobs        (ESR claim index, status/owner indexes, unique partial idempotencyKey, retention partial indexes)
   └── jobevents   (immutable audit trail: JOB_CREATED, JOB_CLAIMED, JOB_COMPLETED, JOB_FAILED, LEASE_EXPIRED, MANUAL_RETRY)
        ▲
        │  Atomic claim (findOneAndUpdate + transaction), lease heartbeat,
        │  independent LeaseRecovery sweep, capped exponential retry / DLQ, retention
Separate Worker Process (server/src/workers/worker.js)
        │
        └── Loopback Metrics HTTP Server (127.0.0.1:9101/metrics, Bearer auth) ──► Prometheus + Grafana (optional)
```

### Architectural Boundaries & Key Guarantees

- **Process separation:** Jobs never execute inside Express request handlers; the HTTP API and background worker run as independent OS processes sharing state through MongoDB `rs0`.
- **At-least-once execution with CAS lock tokens:** Workers claim jobs via `Job.findOneAndUpdate` inside a MongoDB transaction, setting a UUID `lockToken` and `lockedUntil` timestamp. Heartbeats, completions, and failures verify `{ _id, status: 'active', lockedBy, lockToken }` so stale workers cannot overwrite newer owners.
- **Simulated execution boundary:** Only the allowlisted handlers (`SEND_EMAIL`, `GENERATE_REPORT`, `RESIZE_IMAGE`) are accepted; no arbitrary user code is executed and no external emails or file uploads occur.
- **Manual DLQ replay semantics:** `POST /api/jobs/:jobId/retry` increments `retryGeneration`, resets `attemptsMade` to `0` (and `payload.failUntilAttempt` to `0` when present), clears transient lock/error/result fields, and preserves prior `JobEvent` history.

---

## Setup and Installation Instructions

### Prerequisites

- **Node.js:** `>= 26.0.0` (matches `.nvmrc` = `26` and CI `node-version: 26`)
- **Docker & Docker Compose:** Required for the MongoDB 8 single-node replica set (`rs0`), which enables multi-document transactions

### Installation

```bash
# 1. Clone the repository and enter the workspace
git clone <repository-url>
cd frigga-cloud

# 2. Start MongoDB 8 and initialize replica set rs0
docker compose up -d
docker compose exec mongo mongosh --quiet --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })"

# 3. Install workspace dependencies (root, client, server)
npm ci

# 4. Create local environment file and replace JWT_SECRET (>= 32 chars)
cp .env.example .env

# 5. Sync MongoDB indexes (User, Job, JobEvent)
npm run migrate -w server

# 6. (Optional) Seed demo user & 8 curated job fixtures
#    Credentials: demo@example.test / DemoPass!234
npm run seed:demo
```

---

## Instructions to Run the Application

### Option 1: Local Development Mode (Hot Reload)

Run the Express 5 API + Vite React dev server in one terminal and the background worker in a second terminal:

```bash
# Terminal 1: Express API (port 5000) + Vite React dev server (port 5173)
npm run dev

# Terminal 2: Independent Node background worker process
npm run dev:worker
```

Open `http://localhost:5173` in your browser (sign in with `demo@example.test` / `DemoPass!234` if seeded, or create a new account at `/register`).

### Option 2: Local Production-Build Runtime

Build the React bundle into `client/dist` and serve it directly from Express 5 (`/{*splat}` SPA fallback):

```bash
npm run build

# Terminal 1: API serving client/dist at http://localhost:5000
NODE_ENV=production APP_ORIGIN=http://localhost:5000 COOKIE_SECURE=false npm run start -w server

# Terminal 2: Background worker
NODE_ENV=production npm run worker -w server
```

> **Note:** Setting `APP_ORIGIN=http://localhost:5000` matches the `Origin` header sent by browsers on the single-origin production build, and `COOKIE_SECURE=false` allows session cookies over local `http://` (`COOKIE_SECURE=true` is used for HTTPS deployments).

### Option 3: Optional Prometheus & Grafana Telemetry

QueueLens includes an optional Docker Compose `observability` profile ([`docker-compose.yml`](./docker-compose.yml) + [`observability/`](./observability/)) running Prometheus (`:9090`) and Grafana (`:3001`) with a pre-provisioned **`QueueLens — Worker & Queue Telemetry`** dashboard:

1. Enable worker metrics in `.env` (`METRICS_ENABLED=true`, `METRICS_HOST=0.0.0.0`, `METRICS_PORT=9101`, and a `>= 16`-char `METRICS_AUTH_TOKEN`).
2. Start the worker (`npm run dev:worker`) and boot Prometheus + Grafana:
   ```bash
   docker compose --profile observability up -d
   ```
3. Open **http://localhost:3001** (default `admin` / `admin`) → **Dashboards → QueueLens → QueueLens — Worker & Queue Telemetry**.
4. Query raw metrics anytime via:
   ```bash
   curl -H "Authorization: Bearer $METRICS_AUTH_TOKEN" http://127.0.0.1:9101/metrics
   ```

### Available Scripts & Testing

| Command | Description |
|---|---|
| `npm run dev` | Run Express API (`5000`) and Vite React dev server (`5173`) concurrently |
| `npm run dev:worker` | Start the independent Node background worker process |
| `npm run start -w server` | Start the Express API in production mode (serves `client/dist` when built) |
| `npm run worker -w server` | Start the worker process directly |
| `npm run migrate -w server` | Sync MongoDB indexes (`User`, `Job`, `JobEvent`) |
| `npm run retention` | Run one-shot transactional retention cleanup (`server/scripts/runRetention.js`) |
| `npm run seed:demo` | Idempotently seed `demo@example.test` with 8 fixtures (`--reset-demo`, `--count=N`) |
| `npm run lint` | Run ESLint 9 across all workspaces |
| `npm test` | Run server unit tests and client React Testing Library tests |
| `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration` | Run Express + Mongoose + Worker integration suite against Docker `rs0` |
| `npm run test:e2e` | Run Playwright browser E2E suite against `client/dist` + API + worker |
| `npm run build` | Build production React bundle into `client/dist` |
| `npm audit --omit=dev` | Audit production dependencies |

---

## Screenshots & Demonstration

All UI screenshots below were captured directly from the compiled production build across Light and Dark themes (`1440 px` desktop and `360 px` mobile) with zero horizontal overflow ([`client/scripts/captureScreenshots.mjs`](./client/scripts/captureScreenshots.mjs)).

### Public Landing (`/`) & Authentication (`/login`)

| Public Landing — Light (`1440 px`) | Public Landing — Dark (`1440 px`) |
|---|---|
| ![QueueLens public landing page in light theme](./docs/ui/screenshots/landing-light-1440.png) | ![QueueLens public landing page in dark theme](./docs/ui/screenshots/landing-dark-1440.png) |

| Sign In — Light (`1440 px`) | Sign In — Dark (`1440 px`) |
|---|---|
| ![QueueLens sign in split layout in light theme](./docs/ui/screenshots/login-light-1440.png) | ![QueueLens sign in split layout in dark theme](./docs/ui/screenshots/login-dark-1440.png) |

### Queue Dashboard (`/dashboard`) & Jobs Explorer (`/jobs`)

| Queue Overview Dashboard — Light (`1440 px`) | Queue Overview Dashboard — Dark (`1440 px`) |
|---|---|
| ![QueueLens queue overview dashboard in light theme](./docs/ui/screenshots/dashboard-light-1440.png) | ![QueueLens queue overview dashboard in dark theme](./docs/ui/screenshots/dashboard-dark-1440.png) |

| Jobs Explorer — Light (`1440 px`) | Jobs Explorer — Dark (`1440 px`) |
|---|---|
| ![QueueLens jobs explorer table in light theme](./docs/ui/screenshots/jobs-light-1440.png) | ![QueueLens jobs explorer table in dark theme](./docs/ui/screenshots/jobs-dark-1440.png) |

### Job Details & Event Timeline (`/jobs/:jobId`) & Dead Letter Queue (`/dead-letters`)

| Job Details & Timeline — Light (`1440 px`) | Job Details & Timeline — Dark (`1440 px`) |
|---|---|
| ![QueueLens job details and execution history in light theme](./docs/ui/screenshots/job-details-light-1440.png) | ![QueueLens job details and execution history in dark theme](./docs/ui/screenshots/job-details-dark-1440.png) |

| Dead Letter Queue — Light (`1440 px`) | Dead Letter Queue — Dark (`1440 px`) |
|---|---|
| ![QueueLens dead letter queue in light theme](./docs/ui/screenshots/dlq-light-1440.png) | ![QueueLens dead letter queue in dark theme](./docs/ui/screenshots/dlq-dark-1440.png) |

### Mobile Views (`360 px`) & Local Walkthrough Video

| Dashboard Mobile (`360 px`) | Jobs Mobile (`360 px`) | Job Details Mobile (`360 px`) | DLQ Mobile (`360 px`) |
|---|---|---|---|
| ![Dashboard mobile light](./docs/ui/screenshots/dashboard-light-360.png) | ![Jobs mobile dark](./docs/ui/screenshots/jobs-dark-360.png) | ![Job details mobile light](./docs/ui/screenshots/job-details-light-360.png) | ![DLQ mobile dark](./docs/ui/screenshots/dlq-dark-360.png) |

- **Full multi-theme screenshot archive (`24` PNGs across `360 px` and `1440 px`):** [`docs/ui/screenshots/`](./docs/ui/screenshots/)
- **End-to-end local walkthrough recording:** [`docs/assets/queuelens-local-demo.mp4`](./docs/assets/queuelens-local-demo.mp4)

---

## AI Development Experience — Using Code0

QueueLens was built iteratively across phased milestones (`P0`–`P7c` and `UI-1`–`UI-4`) and then audited and hardened on branch `code0-audit` using **Code0** as an AI engineering partner. Rather than blindly accepting generated edits, every Code0 session followed a strict **inspect → hypothesize → minimal-diff → independent-verify** loop:

1. **Source-grounded inspection:** Code0 read the live route handlers, Mongoose models, worker loops, React components, and test suites before proposing any finding, ensuring zero hallucinated symbols or outdated assumptions.
2. **Contract preservation:** Existing REST DTO shapes, MongoDB index guarantees, and UI workflows were preserved while targeting only verified defects, missing concurrency edge cases, and duplicated boilerplate.
3. **Independent verification after every change:** Every accepted recommendation and diff was verified directly against the workspace by running ESLint 9 (`npm run lint`), Vitest unit & React Testing Library suites (`npm test`), Supertest + Mongoose integration suites against a live Docker MongoDB 8 replica set (`npm run test:integration`), Vite production builds (`npm run build`), and Playwright end-to-end browser tests (`npm run test:e2e`).

Full session records and detailed audit reports are preserved in [`docs/code0-development-log.md`](./docs/code0-development-log.md) and [`docs/code0-evidence/`](./docs/code0-evidence/).

### 5 Specific Tasks Performed with Code0

1. **End-to-End Architecture & Job Lifecycle Tracing ([`architecture-review.md`](./docs/code0-evidence/architecture-review.md))**
   - **Task:** Mapped the full lifecycle from `CreateJobDialog` → Express 5 middleware/Zod validation → `jobService.createJob` MongoDB transaction → `claimNextJob` / `jobProcessor` / `LeaseRecovery` / `RetentionService` → frontend TanStack Query polling.
   - **Outcome:** Corrected documentation mismatches (such as documenting `app.js` security middleware, `User` model fields, IP-based `rateLimiters.js` behavior, and independent `LeaseRecovery`/`RetentionService` timers) and produced a verified feature-to-file matrix and Mermaid sequence diagram without speculative production edits.

2. **Security & Session Hardening Audit ([`security-audit.md`](./docs/code0-evidence/security-audit.md))**
   - **Task:** Audited JWT signing/revocation, `HttpOnly` cookies, CSRF `Origin`/`Referer` checks, per-user ownership queries, MongoDB operator injection guards, rate limiting, Pino redaction, and loopback `/metrics` authentication.
   - **Outcome:** Fixed three verified issues—adding `res.headers["set-cookie"]`, `*.lockToken`, `*.METRICS_AUTH_TOKEN`, and `*.MONGODB_URI` to `server/src/utils/logger.js` redaction paths; enforcing `Referer` origin checks when `Origin` is absent in `server/src/middleware/requireSameOrigin.js`; and adding a `mongoose.Types.ObjectId.isValid(payload.sub)` guard + `.lean()` in `server/src/services/authService.js`—backed by 3 new integration regression tests in `server/tests/integration/auth.test.js`.

3. **Worker Reliability & Concurrency Integration Testing ([`reliability-testing.md`](./docs/code0-evidence/reliability-testing.md))**
   - **Task:** Audited concurrent job claiming, `lockToken` compare-and-swap, lease heartbeats, crash recovery, capped exponential backoff, DLQ exhaustion, manual retry, and concurrent idempotency against MongoDB `rs0`.
   - **Outcome:** Identified 5 untested concurrency and timing edge cases and implemented integration tests in `retryAndDlq.test.js`, `leaseRecovery.test.js`, and `workerClaim.test.js` covering simultaneous `Promise.all` idempotency races (`201+200` and `201+409`), concurrent manual retry races (`200+409`), multi-attempt capped backoff, heartbeat lease renewal preventing premature `LeaseRecovery`, and stale `lockToken` rejection on handler failure.

4. **Frontend Form Validation, Accessibility & RTL Test Expansion ([`frontend-review.md`](./docs/code0-evidence/frontend-review.md))**
   - **Task:** Reviewed `CreateJobDialog`, `ModalDialog`, `JobDetailsPage`, and auth forms for duplicate submission protection, numeric coercion bugs, API error surfacing, keyboard navigation, and mobile viewport overflow.
   - **Outcome:** Added a synchronous `mutation.isPending` submit guard, replaced `Number("") === 0` coercion with `parseStrictInteger` in `client/src/lib/validators.js`, cleared stale type-specific errors on job-type switches, surfaced `err.details` in `InlineAlert`, added `max-h-[90dvh] overflow-y-auto` to `ModalDialog`, added `role="tabpanel"` and `ArrowLeft`/`ArrowRight` keyboard switching to `JobDetailsPage`, and expanded `CreateJobDialog.test.jsx` and `JobDetailsPage.test.jsx`.

5. **Cross-Stack Maintainability & Transaction Refactoring ([`maintainability-review.md`](./docs/code0-evidence/maintainability-review.md))**
   - **Task:** Audited backend services, workers, and frontend modules for duplicated logic, unnecessary Mongoose document hydration, separation of concerns, and dead code.
   - **Outcome:** Extracted a shared `runInTransaction()` helper in `server/src/utils/transaction.js` across 7 duplicated `startSession()`/`withTransaction()` blocks (`jobService.js`, `claimNextJob.js`, `jobProcessor.js`, `leaseRecovery.js`, `retentionService.js`), extracted `findExistingIdempotentMatch()` in `jobService.js`, and consolidated `isValidEmail` in `client/src/lib/validators.js`, while re-verifying the full lint, unit, integration, build, and Playwright E2E suites.

### Post-Audit Verification Snapshot

- `npm run lint` — **PASS** (`eslint .`)
- `npm test` — **PASS** (`27` server unit tests across `8` files + `26` client React Testing Library tests across `13` files)
- `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration` — **PASS** (`51` integration tests across `8` files against MongoDB 8 `rs0`)
- `npm run build` — **PASS** (`vite build`)
- `npm run test:e2e` — **PASS** (`10` Playwright E2E tests in `38.3s`)

---

## Further Documentation & Rollback

- **Engineering Docs:** [`docs/PRD.md`](./docs/PRD.md) · [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) · [`docs/TECH_STACK.md`](./docs/TECH_STACK.md) · [`docs/UI_DESIGN.md`](./docs/UI_DESIGN.md) · [`docs/FOLDER_STRUCTURE.md`](./docs/FOLDER_STRUCTURE.md) · [`docs/TESTING_AND_QA.md`](./docs/TESTING_AND_QA.md) · [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md) · [`docs/explain/`](./docs/explain/) · [`CHANGELOG.md`](./CHANGELOG.md)
- **Rollback Procedure:** Check out or revert to the last verified commit (`git revert <commit>`), reinstall pinned packages (`npm ci`), rebuild the client (`npm run build`), run `npm run migrate -w server` (additive idempotent index sync), and re-run `npm run lint`, `npm test`, and `npm run test:integration` before restarting the API and worker processes.
- **Future Work:** Backlog items (`L-001`–`L-003`, `L-005`–`L-010`, `L-012`–`L-015`) are tracked in [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md) §11.
