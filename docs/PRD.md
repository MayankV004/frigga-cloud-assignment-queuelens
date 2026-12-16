# QueueLens — Product Requirements Document

**Status:** Build-ready MVP specification  
**Version:** 1.0  
**Prepared:** 2026-12-15  
**Delivery context:** Frigga Cloud Software Developer Intern practical MERN assignment; 72-hour submission window  
**Primary implementation owner:** One developer, using Code0 and an AI coding agent as development assistance

## 1. Project profile

| Input | QueueLens decision |
|---|---|
| Project name | **QueueLens** |
| One-line idea | A MERN web app that enqueues, executes, monitors, retries, and recovers background jobs through a separate Node.js worker. |
| Target users | Individual application developers and developers investigating failed background work; a technical evaluator reviews the implementation. |
| Core problem | Asynchronous tasks need persistence, execution outside HTTP requests, visible lifecycle history, bounded retries, and safe recovery after worker interruption. |
| Must-have features | Account access; job creation/list/details; separate worker; atomic claim; three allowlisted simulated handlers; retry/backoff; DLQ; manual retry; event history; lease recovery; owner isolation; dashboard counts; tests. |
| Nice-to-have / Later | Push updates, export, cancellation, teams, real external integrations, OpenTelemetry tracing, SDK. *(Playwright E2E `L-011`, retention `L-004`, and Prometheus + Grafana worker metrics `L-007` implemented in P7.)* |
| Constraints | One developer; 72-hour assignment window; limited/free-tier preference; no paid hosting; MERN required; Code0 activities must be documented honestly. |
| Selected stack | React + Vite + Tailwind; Node.js + Express; MongoDB + Mongoose; Zod; cookie JWT; Vitest + Supertest. |
| Scale expectation | Assessment-scale planning envelope: one API process, one or two worker processes, two slots per worker, and approximately 10,000 retained job records as an unverified assumption. Throughput TBD. |

## 2. Product summary

**QueueLens** is a web application for creating, processing, inspecting, and recovering background jobs. It demonstrates a MongoDB-backed job queue with a separate Node.js worker process, atomic job claiming, bounded concurrency, capped exponential retries, lease-based recovery, idempotency, and an execution-history dashboard.

The MVP will process three safe, deterministic demo job types: `SEND_EMAIL`, `GENERATE_REPORT`, and `RESIZE_IMAGE`. These handlers simulate work locally; they do not send real email, call paid APIs, or upload files.

### 1.1 Vision

Give an application developer a small, understandable control panel for seeing what happened to asynchronous work and recovering failed work without inspecting the database manually.

### 1.2 Product goals

1. A user can register, sign in, and manage only their own jobs.
2. A job can be submitted through the UI or REST API and persisted before processing begins.
3. A separate worker process claims and runs eligible jobs without holding the HTTP request open.
4. A job failure is recorded and retried according to a bounded exponential-backoff policy.
5. Jobs that exhaust their automatic attempts are visible in a Dead Letter Queue (DLQ) and can be manually retried.
6. Users can inspect a job's complete event timeline and see aggregate queue statistics.
7. The source code, tests, README, and Code0 activity log are clear enough for an evaluator to inspect and discuss.

### 1.3 Non-goals for the MVP

- Competing with BullMQ, RabbitMQ, Kafka, Temporal, or a production managed queue.
- Exactly-once execution guarantees.
- Arbitrary user-supplied JavaScript or shell execution.
- Real SMTP, cloud image storage, report delivery, or external integrations.
- Multi-tenant organisations, billing, teams, invitations, or role administration.
- Distributed tracing, Prometheus, Grafana, Kubernetes, Redis, or microservices.
- A public SDK or hosted customer-facing queue service.

## 3. Assumptions

| Area | Assumption used by this specification |
|---|---|
| Project identity | QueueLens; no alternative name is in scope. |
| Stack | MERN is mandatory: MongoDB, Express, React, Node.js. Mongoose is the MongoDB ODM. |
| Team | One developer. Code0 and an AI coding agent assist but do not own verification. |
| Timeline | 72 clock hours from receipt of the assignment. Target about 40 focused engineering hours, leaving time for review and submission. |
| Budget | Zero paid hosting budget; use free local services. |
| Hosting | No paid hosting for the MVP. Demonstration and evaluation use a local live run (API + separate worker + React SPA + Docker MongoDB) plus a screen recording and public GitHub repository. Managed cloud hosting (e.g., Render Web Service + Background Worker) is deferred to Post-MVP. |
| Database | Docker single-node MongoDB replica set (`rs0`) for both local development and CI integration tests so multi-document transactions used for event/state consistency are supported reproducibly. |
| Scale | Assessment-scale target: one web/API process, one or two worker processes, two concurrent jobs per worker by default, and up to 10,000 retained job documents as a planning assumption. These are not measured capacity claims. Throughput is TBD. |
| Users | Individual registered users. There are no organisations or cross-user shared queues. |
| Ownership | Each user sees and manages only jobs they created. There is no admin role in the MVP. |
| Job execution | Three allowlisted simulated handlers. No user-supplied code is executed. |
| Retention | Implemented in P7b (`L-004`): bounded transactional cleanup removes `completed` jobs after 30 days (`RETENTION_COMPLETED_DAYS=30` `[DEFAULT ASSUMED]`) and `dead` jobs after 90 days (`RETENTION_DEAD_DAYS=90` `[DEFAULT ASSUMED]`) together with their `JobEvent`s, and expires `idempotencyKey`/`requestFingerprint` after 24 hours (`RETENTION_IDEMPOTENCY_HOURS=24` `[DEFAULT ASSUMED]`) without deleting `queued`/`active` jobs. |
| Language | English UI only; dates and stored timestamps use UTC and are rendered in the browser's locale. |

### Local & CI MongoDB Replica-Set Bootstrap (`rs0`)

Use this `docker-compose.yml` service at the repository root for local development:

```yaml
services:
  mongo:
    image: mongo:8
    command: ["mongod", "--replSet", "rs0", "--bind_ip_all"]
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand('ping').ok"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  mongo_data:
```

Initialize the single-node replica set once after starting the container (`docker compose up -d`):

```bash
docker compose exec mongo mongosh --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })"
```

In CI (`.github/workflows/ci.yml`), run the same `mongo:8` container with `--replSet rs0` and execute the `rs.initiate(...)` command before running `npm run test:integration`.

## 4. Users and personas

### Persona P-01 — Application developer

- **Goal:** Submit asynchronous tasks and understand whether they completed.
- **Pain points:** Long-running operations should not block HTTP requests; failed work is hard to inspect; ad hoc retry logic is easy to get wrong.
- **Primary actions:** Create a job, filter jobs, inspect its payload/result/events, retry a dead job.

### Persona P-02 — Developer on operational duty

- **Goal:** Find failed work, diagnose the last error, and safely retry it.
- **Pain points:** A simple status field does not explain what happened; repeated failures need a visible history; duplicate processing is dangerous.
- **Primary actions:** Open the DLQ, inspect attempt history, read error details, manually retry a job.

### Persona P-03 — Technical evaluator / reviewer

- **Goal:** Verify that the application is a real full-stack system and that its author understands the implementation.
- **Pain points:** Demo dashboards can hide mock behaviour; unclear setup instructions make projects hard to assess; generated code may not be understood.
- **Primary actions:** Run the project, enqueue success/failure jobs, inspect MongoDB and logs, review tests and Code0 notes.

## 5. Core user journeys

1. **First use:** Register → automatically sign in → land on Dashboard → see an empty-state explanation.
2. **Submit work:** Open Jobs → Create Job → choose an allowlisted type → enter validated payload → submit → see `queued` job.
3. **Observe work:** Worker claims job → job becomes `active` → handler completes → job becomes `completed` → timeline records events.
4. **Recover failure:** Use a failure-enabled demo payload → worker records failure → retry is scheduled → after `maxAttempts`, job becomes `dead` → user inspects DLQ → manually retries into a new retry generation.
5. **Inspect history:** Open Job Details → view metadata, current state, result/error, and chronological events.

## 6. User stories and acceptance criteria

### US-001 — Account access

As a developer, I want to register and sign in so that my jobs are associated with my account.

- **Given** a valid name, email, and password, **when** I submit registration, **then** an account is created and an authenticated session is established.
- **Given** an existing email, **when** I register again, **then** the API returns `409 EMAIL_ALREADY_EXISTS` and no duplicate account is created.
- **Given** invalid credentials, **when** I sign in, **then** the API returns `401 INVALID_CREDENTIALS` without revealing which field was incorrect.
- **Given** I sign out, **when** I request a protected endpoint, **then** the API returns `401 UNAUTHENTICATED`.

### US-002 — Submit a job

As a developer, I want to enqueue a background job so that the HTTP request can return without waiting for the work to finish.

- **Given** an authenticated user and a valid allowlisted job type/payload, **when** I submit a job, **then** the API persists a `queued` job and returns `201` with its ID.
- **Given** an invalid type or payload, **when** I submit a job, **then** the API returns `400 VALIDATION_ERROR` and does not create a job.
- **Given** an optional `runAt` in the future, **when** I submit a job, **then** it remains `queued` until the timestamp is due.
- **Given** the same user submits the same idempotency key twice with matching parameters (comparing the stored `requestFingerprint` excluding any defaulted `runAt`), **when** the second request arrives, **then** the existing job is returned (`200`) and a duplicate job is not created.
- **Given** the same user submits the same idempotency key with differing job parameters, **when** the second request arrives, **then** the API returns `409 IDEMPOTENCY_CONFLICT` and does not mutate or create a job.

### US-003 — Find and inspect jobs

As a developer, I want to filter and inspect jobs so that I can find the work I care about.

- **Given** I am signed in, **when** I open Jobs, **then** I see only jobs owned by my account.
- **Given** status/type/priority filters, allowed `sort` option, and pagination, **when** I apply them, **then** the list reflects all supplied filters and the requested page.
- **Given** a job ID belonging to another user, **when** I request its details, **then** the API returns `404 JOB_NOT_FOUND` rather than exposing its existence.

### US-004 — Process jobs asynchronously

As a developer, I want a separate worker to process queued jobs so that the API process does not execute long-running work.

- **Given** a due queued job and a running worker, **when** the worker polls, **then** it atomically claims the job and changes its status to `active`.
- **Given** two workers attempt to claim work concurrently, **when** a job is available, **then** only one worker receives the ownership token for that job.
- **Given** a successful handler, **when** processing finishes, **then** the job becomes `completed`, stores a result, and records a completion event.

### US-005 — Retry failed jobs

As a developer, I want transient failures to be retried automatically so that temporary errors do not require manual intervention.

- **Given** a handler fails and attempts remain, **when** the worker records the failure, **then** the job returns to `queued` with a future `runAt` calculated using capped exponential backoff.
- **Given** a job reaches `maxAttempts`, **when** its final attempt fails, **then** it becomes `dead` and a `JOB_MOVED_TO_DLQ` event is recorded.
- **Given** a job is waiting for a future retry time, **when** a worker polls early, **then** it does not claim the job.

### US-006 — Inspect execution history

As a developer, I want a chronological event timeline so that I can understand each job's lifecycle.

- **Given** a job with prior events, **when** I open its details, **then** I see events ordered by `createdAt` ascending (`_id` ascending tie-breaker) with attempt and generation information where applicable.
- **Given** event metadata, **when** it is shown in the UI, **then** secrets and full sensitive payloads are not exposed in event metadata.

### US-007 — Manually retry a dead job

As an operational developer, I want to retry a dead job after inspecting it so that recovered work can be executed again.

- **Given** a dead job I own, **when** I confirm manual retry via the empty-body `POST /api/jobs/:jobId/retry` endpoint, **then** it returns to `queued`, `retryGeneration` increments, `attemptsMade` resets to zero for the new generation, `payload.failUntilAttempt` (if present) automatically resets to `0`, stale lock/error/result/`startedAt`/`completedAt` fields are cleared, and prior events remain intact.
- **Given** a queued or active job, **when** I request manual retry, **then** the API returns `409 JOB_NOT_RETRYABLE`.

### US-008 — Monitor queue activity

As a developer, I want a dashboard with job counts and recent activity so that I can understand the current queue state.

- **Given** I am signed in, **when** I open Dashboard, **then** I see counts for queued, active, completed, and dead jobs owned by me.
- **Given** I am signed in, **when** `GET /api/dashboard/stats` responds, **then** `totalJobs`, `queued`, `active`, `completed`, `dead`, and `successRate` (`completed / (completed + dead) * 100` rounded to 1 decimal place, or `null` when `completed + dead === 0`) match the exact counts in MongoDB for `createdBy = req.user.id`.
- **Given** jobs change state, **when** the next dashboard poll completes, **then** the displayed statistics refresh without a full page reload.

### US-009 — Recover worker interruptions

As a developer, I want abandoned active jobs to be recovered after a worker lease expires so that a worker crash does not leave work stuck forever.

- **Given** an active job whose `lockedUntil` is in the past, **when** a worker runs lease recovery, **then** the job is requeued with a recorded `LEASE_EXPIRED` event if attempts remain, or moved to `dead` if exhausted.
- **Given** an old worker later attempts to complete a job using an expired lock token, **when** it writes the result, **then** the update is rejected because the lock token no longer matches.

## 7. Functional requirements — MoSCoW

| ID | Priority | Requirement | Primary stories |
|---|---|---|---|
| FR-001 | Must | Register, sign in, sign out, and retrieve the current user through secure HTTP-only cookie sessions. | US-001 |
| FR-002 | Must | Create a job for one of the allowlisted handler types with validated payload, priority, optional schedule, retry configuration, and optional idempotency key. | US-002 |
| FR-003 | Must | List jobs with owner scoping, status/type/priority filters, pagination, and deterministic allowlisted sorting. | US-003 |
| FR-004 | Must | Retrieve one owned job and its stored result/error metadata. | US-003, US-006 |
| FR-005 | Must | Execute jobs in a separate Node.js worker process. | US-004 |
| FR-006 | Must | Atomically claim jobs so concurrent workers cannot both own the same job at the same time. | US-004 |
| FR-007 | Must | Record execution events for creation, claim, success, failure, retry, manual retry, lease expiry, and DLQ transition. | US-005, US-006, US-007, US-009 |
| FR-008 | Must | Retry failed jobs using capped exponential backoff and a maximum attempt count that includes the initial attempt. | US-005 |
| FR-009 | Must | Move exhausted jobs to the `dead` state and expose them through the normal job list filter and DLQ screen. | US-005, US-007 |
| FR-010 | Must | Allow manual retry of owned dead jobs, preserving event history and creating a new retry generation. | US-007 |
| FR-011 | Must | Use a lease and heartbeat for active work and recover expired leases safely. | US-009 |
| FR-012 | Must | Enforce per-user idempotency-key uniqueness with `requestFingerprint` conflict detection (`409 IDEMPOTENCY_CONFLICT`) when a key is provided. | US-002 |
| FR-013 | Must | Validate type-specific payloads and reject unknown handler types; never evaluate user code. | US-002, US-004 |
| FR-014 | Must | Show owned-job counts for queued, active, completed, and dead states. | US-008 |
| FR-015 | Must | Provide health and readiness endpoints for deployment checks. | US-004, US-008 |
| FR-016 | Should | Support priorities 1–5, with 5 highest, and scheduled execution through `runAt`. | US-002, US-004 |
| FR-017 | Should | Provide a deterministic failure flag for demo/test payloads. | US-005 |
| FR-018 | Should | Provide a demo seed script (`server/scripts/seedDemo.js`, implemented in P4) that creates synthetic sample jobs for a local demo account. | US-008 |
| FR-019 | Could | Export a user's jobs and event history as JSON. | — |
| FR-020 | Later | Add live push updates through Server-Sent Events or WebSockets. | — |
| FR-021 | Post-MVP / P7b | **Retention (`L-004`) implemented in P7b** (30d completed, 90d dead, 24h idempotency-key expiry `[DEFAULT ASSUMED]`). Bulk operations, job cancellation (`L-003`), and queue pause/resume remain Later. | — |
| FR-022 | Later | Add organisations, shared queues, admin roles, external integrations, and a public SDK. | — |

## 8. MVP scope and cut line

### In scope

- Single-user-owned jobs; account registration and cookie-based JWT authentication.
- Three simulated handler types with payload validation.
- MongoDB persistence for users, jobs, and job events (via Docker single-node `rs0` replica set).
- Separate worker process with configurable concurrency.
- Atomic claim, unique lock token, lease heartbeat and expired-lease recovery.
- Capped exponential retries; manual retry into a new retry generation; DLQ.
- Idempotency key with `requestFingerprint` conflict detection, priorities 1–5, scheduled execution.
- Dashboard, job list, job details/timeline, create-job form (native `<dialog>`/`<select>`), DLQ view.
- Demo seed script (`server/scripts/seedDemo.js`), unit/integration/UI tests, setup documentation, Code0 activity notes, and local live-demo recording.

### Post-MVP / Out of Scope

- Real email delivery, cloud file processing, report downloads, arbitrary scripts, Redis/BullMQ/Kafka, cancellation, organisation/team management, push notifications, billing, production SLAs, and multi-region deployment.
- **Deferred from MVP build to protect the 72-hour timeline (and outside approved P7 scope unless later scheduled):** Paid cloud hosting / Render deployment (`render.yaml`, Render Web Service + Background Worker), Recharts dashboard charts beyond the four status-count `StatCard`s, server-side/topbar global job search, and a separate `/account/` profile page (replaced by `AccountMenu` in `Topbar`). *(Playwright browser E2E automation was promoted into Post-MVP phase P7a.)*

### Cut line if time runs out

1. Preserve: data persistence, API create/list/detail, separate worker, success/failure, retry/DLQ, user isolation, README, Code0 evidence, and local live-demo recording.
2. Defer first: JSON export, seed data polish, advanced filtering.
3. Do not fake: worker execution, retry state changes, tests, or Code0 usage.

## 9. Non-functional requirements

These are **acceptance targets**, not measured performance claims. Record actual observations in the submission README.

| ID | Area | Target / requirement | Verification |
|---|---|---|---|
| NFR-001 | Performance | Simple API reads return within 500 ms p95 in a local smoke test with 10 concurrent clients and a seeded dataset of 1,000 jobs. | Run documented script; report actual result and machine. |
| NFR-002 | API responsiveness | `POST /api/jobs` persists and acknowledges a job without awaiting handler execution; handler duration must not determine HTTP response time. | Compare API response timing to deliberately delayed handler. |
| NFR-003 | Worker safety | A job has at most one valid current lock token. Stale tokens cannot change job state. | Two-worker claim and stale-token integration tests. |
| NFR-004 | Recovery | An expired lease is eligible for recovery after `JOB_LEASE_MS`; default target is 15 seconds plus one recovery-check interval (`LEASE_RECOVERY_INTERVAL_MS`, default 5 s), running independently of claim-slot availability. | Integration test with injectable clock or shortened test lease. |
| NFR-005 | Availability | No uptime SLA is claimed. API readiness must fail when MongoDB is unavailable; worker must exit non-zero if it cannot establish its required DB connection. | Health endpoint and process-start tests. |
| NFR-006 | Security | Passwords are hashed; JWT is in an HTTP-only cookie; job and event reads are owner-scoped; inputs are allowlisted and size-limited. | Security tests and manual QA. |
| NFR-007 | Accessibility | Target WCAG 2.2 AA for primary workflows: keyboard operation, visible focus, semantic labels, status text not conveyed by color alone, native `<dialog>` focus management and Escape-to-close, and contrast thresholds. | Keyboard and axe/manual checks. |
| NFR-008 | Compatibility | Current stable Chrome, Firefox, and Chromium-based browsers; responsive from 360 px width upward. | Manual viewport checks. |
| NFR-009 | i18n | English-only MVP; persist timestamps in UTC and format with `Intl.DateTimeFormat`. Avoid hard-coded date parsing. | Code review and tests. |
| NFR-010 | Maintainability | Controllers contain HTTP orchestration only; business rules live in services; worker handlers are allowlisted modules. | Architecture/code review. |
| NFR-011 | Logging | Structured JSON logs include request ID, job ID, worker ID, event type, and duration where relevant; never log credentials or complete sensitive payloads. | Inspect logs with seeded data. |

## 10. Success metrics and measurement

| Metric | Definition | How to measure | MVP target |
|---|---|---|---|
| Job submission success | Valid create requests stored and returned successfully / valid create requests submitted in test run. | Integration test report. | 100% in deterministic test suite. |
| Successful processing | Jobs with successful handlers transition to `completed`. | Worker integration test. | 100% of deterministic success fixtures. |
| Retry correctness | Failed jobs schedule the expected attempt count and delay. | Fake-clock unit/integration tests. | 100% of retry-policy test cases. |
| DLQ correctness | Jobs failing all configured attempts become `dead`. | Integration test. | 100% of exhausted-job fixtures. |
| Claim exclusivity | Number of duplicate valid claims for the same job under concurrent claim test. | Two-claimer integration test. | 0 duplicates in test suite. |
| Owner isolation | Cross-user read/write attempts that expose or mutate another user's job. | Authorization tests. | 0 successful unauthorized operations. |
| Documentation completeness | Required README sections and all 8 engineering docs present. | Submission checklist. | 100% complete. |
| Code0 evidence | Actual recorded development activities with prompt, assistance, verification, and outcome. | `docs/code0-development-log.md` and README. | 3–5 truthful activities. |

## 11. Risks and mitigations

| Risk | Likelihood / impact | Mitigation |
|---|---|---|
| Atomic claim/lease bugs | Medium / High | Implement claim and token ownership before UI; add concurrent claim and stale-token tests. |
| Worker feature scope consumes the deadline | High / High | Keep three simulated handlers; implement core success/failure first; follow the cut line. |
| MongoDB transactions fail in local environment | Medium / High | Use the documented Docker single-node `rs0` replica set locally and in CI; verify transaction support in P0. |
| AI-generated code is not understood | Medium / High | Require Code0 to explain plans; inspect diffs; write tests; keep notes on each implementation decision. |
| Duplicate side effects after worker crash | Medium / High | Explain at-least-once delivery; use idempotency keys and deterministic handlers; compare lock tokens before state writes. |
| Event history and job state diverge | Medium / Medium | Use short MongoDB transactions for coupled state/event writes; test rollback behavior. |
| Secret or payload leakage in logs | Medium / High | Redact authorization/cookie fields; log payload summaries only; cap payload size. |

## 12. Open questions

These do not block local development; resolve before any future Post-MVP public deployment:

1. Which public demo account credentials, if any, should be seeded locally by `seedDemo.js`? Do not commit a shared production password.
2. Job retention (`L-004`) is implemented in P7b (`30d` completed, `90d` dead, `24h` idempotency-key expiration `[DEFAULT ASSUMED]`), configurable via `RETENTION_*` env vars.

## 13. Requirement traceability matrix

| User story | Functional requirements | Architecture components | UI screens/components | Implementation tasks |
|---|---|---|---|---|
| US-001 | FR-001 | Auth routes, AuthService, User model, auth middleware | LoginPage, RegisterPage, AppShell | P1-T01–P1-T04, P4-T01–P4-T02 |
| US-002 | FR-002, FR-012, FR-013, FR-016 | JobController, JobService, Job model, validation schemas | CreateJobDialog, JobsPage | P2-T01–P2-T03, P3-T03, P3-T05, P4-T03 |
| US-003 | FR-003, FR-004, FR-013 | JobController, JobService, ownership middleware | JobsPage, JobTable, JobDetailsPage | P2-T02–P2-T03, P4-T03–P4-T04 |
| US-004 | FR-005, FR-006, FR-015, FR-016 | WorkerLoop, ClaimNextJob, HandlerRegistry, Job model | JobStatusBadge, JobDetailsPage | P2-T04–P2-T05, P5-T02 |
| US-005 | FR-007–FR-009, FR-017 | JobProcessor, RetryPolicy, JobEvent model | JobDetailsPage, DLQPage, EventTimeline | P3-T01, P3-T04, P4-T04–P4-T05, P5-T02 |
| US-006 | FR-007 | JobEvent model, EventService | EventTimeline, JobDetailsPage | P2-T03, P4-T04, P5-T01 |
| US-007 | FR-009, FR-010 | JobService.manualRetry, JobEvent model | DLQPage, RetryConfirmationDialog | P3-T04, P4-T05, P5-T02 |
| US-008 | FR-014, FR-018 | DashboardService, Job aggregation queries | DashboardPage, StatCard, RecentJobs | P2-T02, P4-T05–P4-T07 |
| US-009 | FR-011 | Heartbeat, LeaseRecovery, LockTokenGuard | JobDetailsPage, EventTimeline | P3-T02, P5-T02 |

---

**Document control:** Changes to status names, entity fields, API paths, or phase/task IDs must be reflected in `ARCHITECTURE.md`, `FOLDER_STRUCTURE.md`, `IMPLEMENTATION_PLAN.md`, and `CODING_AGENT_PROMPT.md` in the same change.
