# QueueLens — Project Memory

Durable architectural context, design invariants, implementation milestones, and non-negotiable constraints for developers and coding agents working in `queuelens`.

---

## 1. What QueueLens Is

QueueLens is a full-stack MERN (**MongoDB 8 `rs0`**, **Express 5**, **React 19**, **Node.js >= 26**) background job processing and monitoring platform.

- **API process (`server/src/server.js`):** Serves the REST API under `/api/*`, enforces authentication/CSRF/rate limits/Zod validation, enqueues jobs, and in `NODE_ENV=production` serves the compiled SPA from `client/dist`.
- **Worker process (`server/src/workers/worker.js`):** Runs as a **separate OS process**. Polls MongoDB for due jobs, claims them transactionally, renews leases via heartbeats, executes allowlisted simulated handlers, applies capped exponential backoff retries, moves exhausted jobs to the Dead Letter Queue (`dead`), runs periodic lease recovery + retention cleanup, and serves Prometheus metrics on an isolated internal HTTP port.
- **Client SPA (`client/`):** Public editorial landing page (`/`), auth pages (`/login`, `/register`), and a calm, dense operations console (`/dashboard`, `/jobs`, `/jobs/:jobId`, `/dead-letters`), plus a `404` fallback and dev-only `/__ui` gallery.

---

## 2. Core Invariants & Contracts (Do Not Break)

### Architecture & Execution Guarantees
- **Process separation:** Jobs **never** execute inside Express request handlers.
- **MongoDB Replica Set (`rs0`) required:** Multi-document Mongoose transactions (atomic claim + `JobEvent`, retry/DLQ transitions, transactional retention deletes) require a MongoDB replica set (`mongo:8 --replSet rs0`). Do not run against standalone `mongod`.
- **Allowlisted simulated handlers only (`JOB_TYPES`):** `SEND_EMAIL`, `GENERATE_REPORT`, `RESIZE_IMAGE`. Never execute user-supplied code or dispatch real external emails/files.
- **State machine (`server/src/workers/jobTransitions.js`):**
  - `queued` → `active` (worker claim)
  - `active` → `completed` | `queued` (retry with exponential backoff) | `dead` (attempts exhausted)
  - `dead` → `queued` (manual retry only)
  - `completed` is terminal.
- **Atomic claim & lease fencing:**
  - Claim uses `Job.findOneAndUpdate` + transaction on `{ status: 'queued', runAt: { $lte: now } }` sorted by `{ priority: -1, createdAt: 1 }` (backed by compound index `{ status: 1, priority: -1, createdAt: 1, runAt: 1 }`). Do not regress this query into a collection scan.
  - Active jobs carry `lockedBy`, `lockToken` (`select: false`), and `lockedUntil`. Stale `lockToken` values cannot commit completion, failure, or heartbeats.
  - Independent `LeaseRecovery` (`leaseRecovery.js`) reclaims expired `active` jobs cleanly.
- **Manual DLQ retry (`POST /api/jobs/:jobId/retry`):**
  - Contract expects an **empty request body** (no options flag).
  - Increments `retryGeneration`, resets `attemptsMade` to `0`, auto-resets `payload.failUntilAttempt` to `0` if present, clears `lockedBy`/`lockToken`/`lockedUntil`/`lastError`/`result`/`startedAt`/`completedAt`/`deadAt`, sets `status: 'queued'`, and preserves all prior `JobEvent` history.

### Data Model, Ownership & Idempotency
- **Collections:** `users` (`User`), `jobs` (`Job`), `jobevents` (`JobEvent`).
- **Per-user isolation:** Every `/api/jobs*` and `/api/dashboard/stats` query scopes strictly to `createdBy: req.user.id`. `toJobDto` strips `lockToken` and `requestFingerprint`.
- **Four-value sort allowlist (`GET /api/jobs`):** `createdAt_desc` (default), `createdAt_asc`, `priority_desc`, `runAt_asc`. Invalid values return `400` validation error.
- **Dashboard `successRate`:** `completed / (completed + dead) * 100` rounded to `1` decimal, or `null` when there are zero terminal jobs (`DashboardPage` renders `"No finished jobs yet"`).
- **Idempotency (`Idempotency-Key` header):** Stores `requestFingerprint` (excluding defaulted `runAt`). Exact replay returns `200`; mismatched payload/parameters return `409 IDEMPOTENCY_CONFLICT`. Enforced by partial unique index `{ createdBy: 1, idempotencyKey: 1 }`.

### Security & Auth
- **JWT in HttpOnly `SameSite=Lax` cookie (`ql_session`):** Uses `jose`, verified against `User.authVersion` on each authenticated request so logout/password changes invalidate active sessions.
- **Origin & CSP guards:** `helmet()` (strict `script-src 'self'`), `createRequireSameOrigin(env)` checking `APP_ORIGIN`, `express.json({ limit: '64kb' })`, `JOB_MAX_PAYLOAD_BYTES=16384`, and `express-rate-limit` (`RATE_LIMIT_ENABLED`).
- **Environment validation:** `server/src/config/env.js` validates all env vars with Zod (`JWT_SECRET >= 32` chars; `JOB_HEARTBEAT_MS < JOB_LEASE_MS`; when `METRICS_ENABLED=true`, `METRICS_AUTH_TOKEN >= 16` chars). Note: `parseEnv()` defaults `METRICS_ENABLED=false` if omitted, whereas `.env.example` sets `METRICS_ENABLED=true`.

### Data Retention (`L-004` / `P7b`)
- Implemented via bounded, transactional batch cleanup in `server/src/services/retentionService.js` + partial indexes synced by `server/scripts/migrate.js`.
- **Defaults (`[DEFAULT ASSUMED]`):** `RETENTION_COMPLETED_DAYS=30` (`completedAt`), `RETENTION_DEAD_DAYS=90` (`deadAt` with `updatedAt` fallback), `RETENTION_IDEMPOTENCY_HOURS=24` (unsets `idempotencyKey` and `requestFingerprint` without deleting jobs), `RETENTION_BATCH_SIZE=100`, `RETENTION_BATCH_PAUSE_MS=50`, `RETENTION_INTERVAL_MS=3600000`.
- **Invariant:** `queued` and `active` jobs are never deleted; `Job` and matching `JobEvent` deletions happen inside the same MongoDB transaction so no orphaned events remain.

### Worker Telemetry & Observability (`L-007` / `P7c`)
- **Isolated internal server:** Worker metrics are served by `server/src/metrics/metricsServer.js` (`METRICS_HOST:METRICS_PORT`, default `127.0.0.1:9101`), **not** mounted on public Express port `5000`.
- **Bearer auth:** Requires `Authorization: Bearer <METRICS_AUTH_TOKEN>` compared via `crypto.timingSafeEqual` (missing/invalid returns `401`).
- **Metrics exposed (`server/src/metrics/workerMetrics.js`):**
  - `queuelens_job_claim_duration_seconds`
  - `queuelens_job_handler_duration_seconds`
  - `queuelens_job_retries_total`
  - `queuelens_job_dlq_total`
  - `queuelens_lease_recoveries_total`
  - `queuelens_queue_depth` (via `count: 'jobs'` command per status -> `COUNT_SCAN`, `totalDocsExamined: 0`)
- **Label allowlist:** Only `type`, `status`, `outcome`, and bounded `worker_id` buckets (`bucket-0`..`bucket-7`) are permitted. `jobId`, `userId`, and `lockToken` are forbidden and enforced by `assertMetricLabelCompliance`.
- **Grafana + Prometheus:** Optional Docker Compose `observability` profile (`docker-compose.yml` + `observability/`) runs Prometheus (`:9090`) and Grafana (`:3001`) with a pre-provisioned 12-panel dashboard (`QueueLens — Worker & Queue Telemetry`, `5s` refresh). Prometheus scrapes `host.docker.internal:9101`, which requires `METRICS_HOST=0.0.0.0` in host `.env`.

---

## 3. Frontend & Design System Memory (`UI-1`–`UI-4`)

### Stack & Component Rules
- **Allowed UI libraries:** React 19, React Router 7, TanStack Query v5, `motion` (`LazyMotion` + `domAnimation`, `MotionConfig reducedMotion="user"`), `lucide-react`, Tailwind CSS v4 (`@tailwindcss/vite`).
- **Do NOT add:** Radix UI, `shadcn/ui`, CDN fonts/scripts/images. Native HTML `<dialog>` (`showModal()`, Escape-to-close, focus restoration) and native `<select>` are intentional product decisions.
- **Self-hosted Latin variable fonts (`client/src/styles/fonts.css`):** `@fontsource-variable/inter` (preloaded), `@fontsource-variable/jetbrains-mono` (mono IDs/types/payloads/attempts), `@fontsource-variable/newsreader` (editorial serif for landing & auth).
- **Single status source of truth:** `JOB_STATUS_MAP` in `client/src/lib/jobStatus.js` controls icon, text label (`Queued`, `Active`, `Completed`, `Dead` — never `Pending`/`Running`/`Failed`), and semantic badge/border tokens (`--status-{queued,active,completed,dead}-{fg,bg,border}`). Neutral `--status-neutral-*` tokens are reserved for future `cancelled`/`paused` states.

### Dual Visual Surfaces & Theme Engine
- **Theme engine:** 3-state `system` (default) / `light` / `dark` persisted in `localStorage['ql-theme']`. `client/public/theme-init.js` loads synchronously in `client/index.html` `<head>` (CSP-safe `script-src 'self'`) to set `data-theme` and `color-scheme` before first paint with zero FOUC.
- **Operations Console theme (`client/src/styles/tokens.css`):**
  - Calm Plain/Linear-inspired console with Forest/Emerald accent (`#047857` light / `#34d399` dark).
  - Light canvas `#f8f9fb` + `#ffffff` surface; Dark obsidian canvas `#0b0d10` + `#111318` surface (never `#000`).
  - App shell: collapsible desktop icon rail (`240 px` / `68 px`, `ql-sidebar-collapsed`), mobile focus-managed drawer (`< 1024 px`), sticky topbar (`56 px`) with `ThemeToggle` and `AccountMenu`, footer `"Simulated worker mode"` pill, content max-width `1280 px`.
  - **Polling-safe motion:** TanStack Query refetches must never replay entrance staggers; numbers tween only on actual change (`AnimatedNumber`); list items key on stable `job.id`.
- **Warm Paper Editorial scope (`.ql-landing-paper`):**
  - Used on `LandingPage` (`/`), `AuthLayout` (`/login`, `/register`), and `NotFoundPage` (`*`).
  - Light warm paper (`#faf8f4` bg, `#ffffff` surface, `#f2efe7` raised) / Dark warm charcoal (`#181715` bg, `#21201d` surface).
  - **Landing (`/`):** Borderless floating nav (`ThemeToggle compact`, `#how-it-works`, `#features`, `GitHub`, `Sign in` / `Get started` or `Open dashboard`), centered `Newsreader Variable` serif Hero (`"Background jobs you can actually see."`) **without** any live simulation or stack-trace strip, borderless `How it works` + `Lifecycle states at a glance` + `Capabilities` grid + final CTA + minimal footer.
  - **Auth (`/login`, `/register`):** Mounted inside shared `AuthLayout.jsx` (`>= 1024 px` 50/50 split with subtle grid left brand panel; `< 1024 px` centered borderless transparent form). Contains `Back to home` pill, `ThemeToggle compact`, and a vertically anchored `Sign in | Create account` pill switcher (`p-1.5`, gliding `.ql-toggle-thumb` `w-[calc(50%-6px)]`, `min-w-[144px] sm:min-w-[156px]`, `px-5 py-2.5 text-sm`), underline icon inputs (`variant="underline"`), and `rounded-full` submit CTA.
- **Dev-only gallery:** `/__ui` (`UiKitchenSinkPage`) renders only when `import.meta.env.DEV` is true.

---

## 4. Current Milestone State & File Pointers

- **Completed phases:** `P0`–`P6` (MVP backend, worker, UI, tests, benchmarks), `P7a` (`L-011` Playwright E2E), `P7b` (`L-004` retention), `P7c` (`L-007` Prometheus + Grafana observability), `UI-1`–`UI-4` (redesign, contrast audit, Lighthouse audit, multi-viewport/theme screenshots, and Landing/Auth editorial polish).
- **Latest `main` state:** Clean on `main` (`d8a92a7`), matching `origin/main`.
- **Key documentation:**
  - `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md`, `docs/UI_DESIGN.md`, `docs/FOLDER_STRUCTURE.md`, `docs/TESTING_AND_QA.md`, `docs/IMPLEMENTATION_PLAN.md`, `CHANGELOG.md`, `README.md`, `docs/explain/`.
- **Explicitly deferred (Future Work — do not build unrequested):**
  - `L-001` (SSE/WebSocket live updates), `L-002` (real external handlers), `L-003` (cancel/pause/resume), `L-005` (org RBAC), `L-006` (per-type concurrency / priority aging / tenant fairness), `L-007` OTel distributed tracing, `L-008` (Redis/BullMQ adapter), `L-009` (SDK & webhooks), `L-010` (Recharts charts beyond `--chart-1..6` tokens), `L-012` (global/server search), `L-013` (`/account/` route), `L-014` (cloud hosting / Render), `L-015` (Radix/`shadcn` migration), plus command palette, customizable dashboards, and i18n.
