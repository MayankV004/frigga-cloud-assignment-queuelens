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
| `npm run seed:demo` | Idempotently seed `demo@example.test` with 8 fixtures (`--reset-demo`, `--count=N`) |
| `npm run lint` | Run ESLint 9 across all workspaces |
| `npm test` | Run server unit tests and client React Testing Library tests |
| `RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration` | Run Express + Mongoose + Worker integration suite against Docker `rs0` |
| `npm run build` | Build production React bundle into `client/dist` |
| `npm audit --omit=dev` | Audit production dependencies |

---

## Verification & UI walkthrough

Screenshots and a local live-demo recording captured against the production server + worker (`http://localhost:5000`) are stored in [`docs/assets/`](./docs/assets/):

- [`docs/assets/dashboard.png`](./docs/assets/dashboard.png) — Queue overview KPI cards and recent jobs
- [`docs/assets/jobs.png`](./docs/assets/jobs.png) — Filtered jobs table and sort controls
- [`docs/assets/create-job-dialog.png`](./docs/assets/create-job-dialog.png) — Native `<dialog>` job creation modal
- [`docs/assets/job-details.png`](./docs/assets/job-details.png) — Completed job detail view, simulated output, and `JobEvent` timeline
- [`docs/assets/dlq.png`](./docs/assets/dlq.png) — Dead Letter Queue inspection and manual retry trigger
- [`docs/assets/mobile-dashboard.png`](./docs/assets/mobile-dashboard.png) — `360 px` responsive layout check
- [`docs/assets/queuelens-local-demo.mp4`](./docs/assets/queuelens-local-demo.mp4) — End-to-end local walkthrough recording

Full test counts, security check outcomes, 1,000-job benchmark measurements, and MongoDB `explain("executionStats")` results are documented in [`docs/TESTING_AND_QA.md`](./docs/TESTING_AND_QA.md).

---

## Rollback procedure

If a change must be rolled back locally or in CI:

1. Check out or revert to the last verified Git commit (`git checkout <commit>` or `git revert <commit>`).
2. Reinstall pinned dependencies (`npm ci`) and rebuild the client (`npm run build`).
3. Run `npm run migrate -w server` (additive index synchronization is idempotent; no destructive schema migrations exist in the MVP).
4. Re-run `npm run lint`, `npm test`, and `npm run test:integration` against `rs0` before restarting API and worker processes.

---

## Engineering documentation & limitations

- [`docs/PRD.md`](./docs/PRD.md) — Requirements and scope boundaries
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System design, REST DTO contracts, state machine, ADRs
- [`docs/TESTING_AND_QA.md`](./docs/TESTING_AND_QA.md) — Test matrix, security checks, and P5 measured results
- [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md) — Phased plan (`P0`–`P6`) and Post-MVP backlog (`P7`)
- [`docs/code0-development-log.md`](./docs/code0-development-log.md) — AI-assisted engineering log and independent verification record

**Known MVP limitations:** Polling is used instead of WebSockets/SSE; handlers simulate work locally; `@vitest/coverage-v8` is not installed so percentage line coverage is omitted; Playwright E2E and cloud hosting are deferred to Post-MVP (`P7`).
