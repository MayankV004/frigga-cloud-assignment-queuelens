# QueueLens — Architecture and Technical Design

**Version:** 1.0  
**Date:** 2026-12-15  
**Architecture style:** Modular monolith + independent worker process  
**API style:** REST over HTTP/JSON  
**Database:** MongoDB with Mongoose

## 1. Architecture goals and constraints

1. Keep the application understandable for one developer and a 72-hour assessment.
2. Persist jobs before acknowledging requests.
3. Execute jobs outside the Express request/response lifecycle.
4. Ensure only one current worker lock token owns a job at a time.
5. Recover jobs abandoned by crashed workers.
6. Preserve a chronological event history for diagnosis.
7. Keep job handlers allowlisted and deterministic; never execute user-supplied code.
8. Avoid external queue infrastructure in the MVP. MongoDB is both the application database and queue persistence layer.

## 2. System overview

### 2.1 C4-style context diagram

```mermaid
flowchart LR
    Dev[Developer / QueueLens User]
    Eval[Technical Evaluator]
    QL[QueueLens Application]
    Mongo[(Docker MongoDB rs0 replica set)]

    Dev -->|Browser: HTTP localhost| QL
    Eval -->|Browser / API checks| QL
    QL <-->|User, job, event data| Mongo
```

### 2.2 Container diagram

```mermaid
flowchart TB
    Browser[Browser]
    subgraph QueueLens[QueueLens deployment]
      React[React SPA\nVite build]
      API[Express API process\nNode.js]
      Worker[Worker process\nNode.js]
      Handlers[Allowlisted handler registry]
    end
    DB[(MongoDB rs0\nusers, jobs, jobEvents)]

    Browser -->|HTTP / JSON / HTTP-only cookie| React
    React -->|/api requests| API
    API -->|Mongoose queries / transactions| DB
    Worker -->|Atomic claim / lease / state updates| DB
    Worker --> Handlers
```

Production-mode local verification (`npm run start -w server`) can serve the React build from Express on the same origin. During development, Vite proxies `/api` to Express. The worker is a separate process and does not expose a public HTTP port.

## 3. Container responsibilities

| Container / module | Responsibility | Must not do |
|---|---|---|
| React SPA | Lazy-loaded public landing `/`, split auth (`/login`, `/register`), styled `404` catch-all, dashboard, job explorer, create job, details/timeline, DLQ, theme engine (`system`/`light`/`dark` via blocking `index.html` script + `ThemeProvider`), `LazyMotion` route transitions, and dev-only `/__ui` kitchen sink. Uses same-origin API and TanStack Query. | Run job handlers, call external font/CDN URLs, or contain secrets. |
| Express API | Authenticate requests, validate inputs, authorize ownership, call services, return JSON, serve production SPA assets. | Execute background handlers inside request handlers. |
| Job services | Create/list/read/retry jobs; enforce state transitions and user ownership. | Know about React components or browser state. |
| Worker process | Poll, recover leases, atomically claim due jobs, execute handlers with bounded concurrency, persist outcome/events. | Accept arbitrary user code or public HTTP traffic. |
| Handler registry | Map known job types to validated asynchronous functions. | Dynamically import an arbitrary path from a payload. |
| MongoDB | Persist users, jobs, and events; provide atomic document updates and transactions. | Act as an unbounded log store if `RETENTION_ENABLED` is turned off. |

## 4. Component breakdown

### API process

- `AuthController`: register, login, logout, current user.
- `AuthService`: password hashing, credential verification, JWT issue/verification support.
- `JobController`: HTTP parameter/body handling for job APIs.
- `JobService`: business rules for create/list/get/manual retry and ownership.
- `DashboardService`: aggregate per-user job counts.
- `AuthMiddleware`: parse cookie, verify JWT, load user and verify `authVersion`.
- `ValidationMiddleware`: parse Zod schemas and reject invalid requests.
- `ErrorMiddleware`: normalize errors into the common response contract.
- `RequestIdMiddleware`: attach or generate a request ID.

### Worker process

- `WorkerLoop`: maintain up to `WORKER_CONCURRENCY` active slots and claim sequentially up to available slots on each poll tick.
- `LeaseRecovery`: run on an independent interval (`LEASE_RECOVERY_INTERVAL_MS`, default `5000` ms; batch limit `LEASE_RECOVERY_BATCH_SIZE`, default `20`), decoupled from claim-slot availability, to find expired active jobs and requeue or dead-letter them.
- `ClaimNextJob`: atomically claim the next due job and create a unique `lockToken`.
- `JobProcessor`: run a handler, heartbeat the lease, enforce timeout, and persist success/failure.
- `RetryPolicy`: compute capped exponential delay.
- `HandlerRegistry`: allowlisted `SEND_EMAIL`, `GENERATE_REPORT`, and `RESIZE_IMAGE` handlers.
- `ShutdownManager`: stop new claims and lease sweeps on `SIGTERM`/`SIGINT`, wait for in-flight handlers up to `WORKER_SHUTDOWN_GRACE_MS` (default `10000` ms), then exit.

## 5. Core domain rules

### 5.1 Job state machine

Persist exactly these four status values:

- `queued`: eligible when `runAt <= now`.
- `active`: currently owned by one worker lock token.
- `completed`: handler completed successfully.
- `dead`: automatic attempts exhausted; eligible for manual retry by its owner.

```mermaid
stateDiagram-v2
    [*] --> queued: create
    queued --> active: atomic claim
    active --> completed: handler success + valid lock token
    active --> queued: handler failure, attempts remain
    active --> dead: handler failure, attempts exhausted
    active --> queued: lease expired, attempts remain
    active --> dead: lease expired, attempts exhausted
    dead --> queued: owner manual retry / new generation
```

Rules:

1. `maxAttempts` includes the initial execution. With `maxAttempts = 3`, the worker may claim the job three times in one retry generation.
2. `attemptsMade` increments when a worker successfully claims the job, not when it starts an HTTP request.
3. After a failure, if `attemptsMade < maxAttempts`, transition to `queued`, set `runAt` to the next retry time, set `lastError`, and `$unset` `lockedBy`, `lockToken`, and `lockedUntil`. Otherwise transition to `dead`, set `lastError`, and `$unset` the three lock fields. On `active -> completed`, set `status = "completed"`, `result`, and `completedAt`, and `$unset` `lockedBy`, `lockToken`, `lockedUntil`, and `lastError`.
4. Manual retry is allowed only from `dead` via an empty-body `POST /api/jobs/:jobId/retry`. It increments `retryGeneration`, sets `attemptsMade = 0`, sets `runAt = now`, automatically resets `payload.failUntilAttempt` to `0` if present (so retried demo dead jobs can succeed), `$unset`s `lockedBy`, `lockToken`, `lockedUntil`, `lastError`, `result`, `startedAt`, and `completedAt`, and preserves prior `JobEvent` documents and the immutable `requestFingerprint`.
5. The worker may update an active job only when both `lockedBy` and `lockToken` still match its claim.
6. There is no pause, cancel, or delete operation in the MVP.

### 5.2 Retry policy

For retry after attempt `n`:

`delayMs = min(backoffMs * 2 ** (n - 1), maxBackoffMs)`

Defaults: `backoffMs = 2,000`; `maxBackoffMs = 60,000`. No random jitter is used in the MVP so behaviour is reproducible in tests. This is an intentional simplicity trade-off; jitter is a Later improvement for large distributed deployments.

### 5.3 Lease policy

Defaults:

- `JOB_LEASE_MS = 15000`
- `JOB_HEARTBEAT_MS = 5000`
- `JOB_POLL_INTERVAL_MS = 1000`
- `LEASE_RECOVERY_INTERVAL_MS = 5000`
- `LEASE_RECOVERY_BATCH_SIZE = 20`
- `JOB_HANDLER_TIMEOUT_MS = 30000`
- `WORKER_SHUTDOWN_GRACE_MS = 10000`

A worker extends `lockedUntil` only when the job is still `active` and its `lockToken` matches. If heartbeat fails, the worker treats ownership as lost and aborts cooperatively where possible. An independent recovery pass handles expired leases regardless of whether claim slots are full. A stale worker cannot commit a result after another worker has recovered/reclaimed the job.

### 5.4 Delivery semantics

The system provides **at-least-once execution**, not exactly-once execution. A process can perform a side effect and crash before persisting completion. A later worker may run the job again. Every handler must be idempotent or use a stable idempotency key for its external side effect. The MVP handlers are simulations and must not create irreversible external effects.

## 6. Important data flows

### 6.1 Enqueue a job

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant API as Express API
    participant JS as JobService
    participant DB as MongoDB
    User->>UI: Submit Create Job form
    UI->>API: POST /api/jobs + session cookie
    API->>API: Authenticate and validate request
    API->>JS: createJob(userId, input)
    JS->>DB: Check per-user idempotency key
    alt Existing idempotency key and matching requestFingerprint
      DB-->>JS: Existing job
      JS-->>API: Existing job (idempotent replay)
      API-->>UI: 200 + existing job
    else Existing idempotency key and differing requestFingerprint
      DB-->>JS: Existing job mismatch
      JS-->>API: Conflict error
      API-->>UI: 409 IDEMPOTENCY_CONFLICT
    else New job
      JS->>DB: Transaction: insert Job + JOB_CREATED event
      DB-->>JS: Persisted queued job
      JS-->>API: Created job
      API-->>UI: 201 + job summary
    end
    Note over UI,DB: Worker processes the job asynchronously after response.
```

### 6.2 Claim and execute a job

```mermaid
sequenceDiagram
    participant W as WorkerLoop
    participant DB as MongoDB
    participant H as HandlerRegistry
    W->>DB: Find due queued job + atomic update to active
    DB-->>W: Job + workerId + lockToken
    W->>DB: Insert JOB_CLAIMED event (same transaction)
    W->>H: Execute allowlisted handler(payload, AbortSignal)
    loop While handler is running
      W->>DB: Extend lockedUntil using matching lockToken
      DB-->>W: Updated / ownership lost
    end
    alt Handler success and token still valid
      H-->>W: result
      W->>DB: Transaction: active->completed + JOB_COMPLETED event
    else Handler fails and attempts remain
      H-->>W: error
      W->>DB: Transaction: active->queued + runAt + failure/retry events
    else Attempts exhausted
      H-->>W: error
      W->>DB: Transaction: active->dead + failure/DLQ events
    end
```

### 6.3 Expired lease recovery and manual retry

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant API as Express API
    participant W as Worker
    participant DB as MongoDB
    W->>DB: Find active jobs with lockedUntil <= now
    W->>DB: Transaction: recover job if lock is still expired
    alt Attempts remain
      DB->>DB: active -> queued, clear lock, set retry runAt
      DB->>DB: Add LEASE_EXPIRED and RETRY_SCHEDULED events
    else Attempts exhausted
      DB->>DB: active -> dead, clear lock
      DB->>DB: Add LEASE_EXPIRED and JOB_MOVED_TO_DLQ events
    end
    User->>UI: Open dead job and choose Retry
    UI->>API: POST /api/jobs/:jobId/retry
    API->>DB: Verify owner and status=dead
    API->>DB: Transaction: dead->queued, generation++, attempts=0, reset failUntilAttempt=0, MANUAL_RETRY event
    DB-->>API: Updated job
    API-->>UI: 200 + queued job
```

## 7. Database design

MongoDB collections use these names: `users`, `jobs`, `jobEvents`. Object IDs are MongoDB `ObjectId`. All timestamps are BSON dates stored in UTC.

### 7.1 Entity relationship diagram

```mermaid
erDiagram
    USER ||--o{ JOB : creates
    JOB ||--o{ JOB_EVENT : records

    USER {
      ObjectId _id PK
      string name
      string email UK
      string passwordHash
      number authVersion
      date createdAt
      date updatedAt
    }
    JOB {
      ObjectId _id PK
      ObjectId createdBy FK
      string name
      string type
      object payload
      string status
      number priority
      date runAt
      number attemptsMade
      number maxAttempts
      number backoffMs
      number retryGeneration
      string idempotencyKey
      string requestFingerprint
      string lockedBy
      string lockToken
      date lockedUntil
      string lastError
      object result
      date startedAt
      date completedAt
      date createdAt
      date updatedAt
    }
    JOB_EVENT {
      ObjectId _id PK
      ObjectId jobId FK
      ObjectId userId FK
      string eventType
      string message
      number attempt
      number generation
      object metadata
      date createdAt
    }
```

### 7.2 `users` collection

| Field | BSON / Mongoose type | Rules |
|---|---|---|
| `_id` | ObjectId | MongoDB generated. |
| `name` | String | Required; trimmed; 2–80 characters. |
| `email` | String | Required; normalized lowercase; unique; max 254 characters. |
| `passwordHash` | String | Required; generated by bcryptjs; never returned by API. |
| `authVersion` | Number | Required; integer default 0; incremented on logout to invalidate all current JWTs. |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps. |

Indexes: unique `{ email: 1 }`.

### 7.3 `jobs` collection

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | MongoDB generated. |
| `createdBy` | ObjectId | Required; references `User`; immutable after create. |
| `name` | String | Required; trimmed; 3–120 characters. |
| `type` | String enum | `SEND_EMAIL`, `GENERATE_REPORT`, `RESIZE_IMAGE`. |
| `payload` | Mixed/Object | Required; handler-specific Zod schema; serialized size <= 16 KiB. |
| `status` | String enum | `queued`, `active`, `completed`, `dead`; default `queued`. |
| `priority` | Number | Integer 1–5; default 3; 5 highest. |
| `runAt` | Date | Required; default current time; due when <= current time. |
| `attemptsMade` | Number | Integer >=0; default 0; increments on successful claim. |
| `maxAttempts` | Number | Integer 1–5; default 3; includes initial attempt. |
| `backoffMs` | Number | Integer 100–60,000; default 2,000. |
| `retryGeneration` | Number | Integer >=0; default 0; increments only for manual retry. |
| `idempotencyKey` | String | Optional; trimmed; 1–128 chars; unique per `createdBy` when present. |
| `requestFingerprint` | String | Optional; SHA-256 hex digest computed when `idempotencyKey` is provided from `{ name, type, payload, priority, maxAttempts, backoffMs, runAt: input.runAt ? new Date(input.runAt).toISOString() : null }` (excluding defaulted `runAt`); immutable after creation so manual retry's `failUntilAttempt` reset does not break idempotent replay; never returned by API. |
| `lockedBy` | String | Optional worker identifier; present only for active job. |
| `lockToken` | String | Optional random UUID; changes on every claim; never returned by API. |
| `lockedUntil` | Date | Optional lease expiration; present only for active job. |
| `lastError` | String | Optional sanitized message; max 2,000 chars; unset on `completed` and manual retry. |
| `result` | Mixed/Object | Optional bounded handler result; max 16 KiB; unset on manual retry. |
| `startedAt` | Date | First successful claim timestamp for current lifecycle (set on claim only when unset; cleared on manual retry); optional. |
| `completedAt` | Date | Set only on successful completion; optional; unset on manual retry. |
| `deadAt` | Date | Set when exhausting retries or expiring final lease (`status: 'dead'`); optional; unset on manual retry. |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps. |

Indexes:

- `{ createdBy: 1, createdAt: -1 }` for user's job list.
- `{ createdBy: 1, status: 1, createdAt: -1 }` for status-filtered list.
- `{ status: 1, priority: -1, createdAt: 1, runAt: 1 }` as the queue-claim index. Note on ESR order: because range field `runAt` follows sort fields `priority` and `createdAt`, MongoDB scans past future-scheduled higher-priority queued jobs on each poll; this trade-off is acceptable within the 10,000-job assessment envelope and must be verified with `explain("executionStats")` using future-scheduled fixtures in P3/P5.
- `{ status: 1, lockedUntil: 1 }` for lease recovery.
- Unique partial `{ createdBy: 1, idempotencyKey: 1 }` where `idempotencyKey` is a string.
- Retention partial `{ completedAt: 1 }` where `status: 'completed'`.
- Retention partial `{ deadAt: 1, updatedAt: 1 }` where `status: 'dead'` (supports `deadAt` with `updatedAt` fallback for pre-migration records).
- Retention partial `{ createdAt: 1 }` where `idempotencyKey` is a string (for 24h key expiry without touching `queued`/`active` claim queries).

Constraints: active jobs must have `lockedBy`, `lockToken`, and `lockedUntil`; non-active jobs must have those lock fields unset; `completed` jobs must have `completedAt` and no `lastError`; `dead` jobs must not be claimable by the worker. Enforce state transitions in services, not only in Mongoose schema validators.

### 7.4 `jobEvents` collection

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | MongoDB generated. |
| `jobId` | ObjectId | Required reference to Job. |
| `userId` | ObjectId | Required owner ID, copied for efficient owner-scoped event queries. |
| `eventType` | String enum | `JOB_CREATED`, `JOB_CLAIMED`, `JOB_COMPLETED`, `JOB_FAILED`, `RETRY_SCHEDULED`, `JOB_MOVED_TO_DLQ`, `LEASE_EXPIRED`, `MANUAL_RETRY`. |
| `message` | String | Required, human-readable, max 240 characters. |
| `attempt` | Number | Integer >=0; default 0. |
| `generation` | Number | Integer >=0; default 0. |
| `metadata` | Object | Allowlisted safe values only; no secrets or full raw payload. |
| `createdAt` | Date | Immutable creation time. |

Indexes: `{ jobId: 1, createdAt: 1, _id: 1 }` (deterministic tie-breaker when two events are created in the same millisecond inside one transaction); `{ userId: 1, createdAt: -1 }` only if needed for recent activity. Expired terminal jobs and their `JobEvent`s are deleted together via batched transactional cleanup (`L-004` in P7b) rather than independent TTL indexes so no orphaned `JobEvent`s remain.

### 7.4a Retention & archiving design decision (Batched cleanup vs. TTL indexes)

QueueLens chooses a **bounded batched cleanup job** (`server/src/services/retentionService.js`, invoked periodically by `WorkerLoop` via `RETENTION_INTERVAL_MS` `[DEFAULT ASSUMED]` and manually via `npm run retention -w server`) instead of MongoDB TTL indexes for three reasons:
1. **No orphaned `JobEvent`s:** Each batch finds up to `RETENTION_BATCH_SIZE` (`100` `[DEFAULT ASSUMED]`) expired terminal job IDs, verifies terminal status inside a MongoDB `rs0` transaction, and deletes matching `JobEvent`s (`{ jobId: { $in: terminalIds } }`) together with their parent `Job` documents (`status: { $in: ['completed', 'dead'] }`). Independent collection-level TTL indexes on `JobEvent.createdAt` or `Job.completedAt` cannot coordinate cross-collection deletes and would leave orphaned events or prematurely trim early events on long-running/retried jobs.
2. **Preserve `queued`/`active` jobs on `idempotencyKey` expiry:** Expiring `idempotencyKey` after `RETENTION_IDEMPOTENCY_HOURS` (`24` `[DEFAULT ASSUMED]`) uses `$unset: { idempotencyKey: '', requestFingerprint: '' }`, freeing the partial unique key without deleting active or recent jobs. TTL indexes can only delete entire documents.
3. **Bounded DB impact & claim-index safety:** Small batches with `RETENTION_BATCH_PAUSE_MS` (`50` ms `[DEFAULT ASSUMED]`) pauses prevent WiredTiger write spikes, while partial retention indexes exclude `queued`/`active` rows so `claimNextJob` keeps using `status_1_priority_-1_createdAt_1_runAt_1`.

### 7.5 State/event consistency and transaction requirement

Job state transitions that also create an event must run in a short MongoDB transaction. This includes create, claim, complete, fail/retry, lease recovery, and manual retry. A transaction requires a replica-set or sharded deployment. Use the documented Docker single-node `rs0` replica set for local development and CI (`PRD.md` §3). Never hold a transaction open while a handler is executing; handler execution occurs outside the transaction. Note for Mongoose 9: pass an array to `JobEvent.create([doc], { session })` inside transactions.

### 7.6 Migration strategy

Mongoose is not a relational migration framework. For this MVP:

1. Keep schema changes in version control.
2. Add `server/scripts/migrate.js` for explicit, idempotent data/index migrations when a change requires one.
3. Do not rely on destructive `dropDatabase()` in startup code.
4. On startup, `connectDatabase()` verifies replica-set transaction capability (via `hello`/`isMaster`) and sets `indexesReady = true` only after required indexes are synchronized (`ensureIndexes()`/`syncIndexes()`); log index creation failures and fail readiness if required indexes are missing.
5. Any future schema change must include a migration note in this document and a backward-compatible rollout where practical.

## 8. REST API contract

Base path: `/api`. Content type: `application/json`. Authenticated endpoints use the `ql_session` HTTP-only cookie. All job routes are owner-scoped.

### 8.1 Common response shapes & DTO projections

Success:

```json
{
  "data": {},
  "meta": { "requestId": "req_example" }
}
```

Error:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [],
    "requestId": "req_example"
  }
}
```

DTO projections:

- **User DTO:** `{ id, name, email, createdAt }` (never return `passwordHash` or `authVersion`).
- **Job DTO:** `{ id, createdBy, name, type, payload, status, priority, runAt, attemptsMade, maxAttempts, backoffMs, retryGeneration, idempotencyKey, lockedBy, lockedUntil, lastError, result, startedAt, completedAt, deadAt, createdAt, updatedAt }` (never return `lockToken` or `requestFingerprint`).

Never include stack traces, password hashes, JWTs, `lockToken`, `requestFingerprint`, cookies, raw secrets, or another user's job data in a response.

### 8.2 Endpoint table

| Method | Path | Auth | Request | Success response | Main error codes |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | No | `{ name, email, password }` | `201 { data: { user } }` + session cookie | `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`, `429 RATE_LIMITED` |
| POST | `/api/auth/login` | No | `{ email, password }` | `200 { data: { user } }` + session cookie | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED` |
| POST | `/api/auth/logout` | Yes | Empty JSON body | `200 { data: { loggedOut: true } }`; clears cookie and increments `authVersion` | `401 UNAUTHENTICATED` |
| GET | `/api/auth/me` | Yes | None | `200 { data: { user } }` | `401 UNAUTHENTICATED` |
| POST | `/api/jobs` | Yes | `{ name, type, payload, priority?, runAt?, maxAttempts?, backoffMs?, idempotencyKey? }` | `201 { data: { job } }`; repeated key with matching `requestFingerprint` returns `200` with existing job | `400 VALIDATION_ERROR`, `401`, `409 IDEMPOTENCY_CONFLICT`, `413 PAYLOAD_TOO_LARGE`, `429 RATE_LIMITED` |
| GET | `/api/jobs` | Yes | Query: `status?`, `type?`, `priority?`, `page?` (default `1`), `limit?` (default `20`, max `100`), `sort?` (`createdAt_desc` default, `createdAt_asc`, `priority_desc`, `runAt_asc`; invalid value returns `400 VALIDATION_ERROR`) | `200 { data: { jobs }, meta: { page, limit, total, requestId } }` | `400 VALIDATION_ERROR`, `401` |
| GET | `/api/jobs/:jobId` | Yes | Path ObjectId | `200 { data: { job } }` | `400 INVALID_ID`, `401`, `404 JOB_NOT_FOUND` |
| GET | `/api/jobs/:jobId/events` | Yes | Query: `page?` (default `1`), `limit?` (default `50`, max `100`); sorted `{ createdAt: 1, _id: 1 }` | `200 { data: { events }, meta: ... }` | `400`, `401`, `404` |
| POST | `/api/jobs/:jobId/retry` | Yes | Empty JSON body (auto-resets `payload.failUntilAttempt` to `0` if present) | `200 { data: { job } }` | `400 INVALID_ID`, `401`, `404`, `409 JOB_NOT_RETRYABLE` |
| GET | `/api/dashboard/stats` | Yes | None | `200 { data: { totalJobs, queued, active, completed, dead, successRate } }` (`successRate` = `completed + dead === 0 ? null : Math.round((completed / (completed + dead)) * 1000) / 10`) | `401`, `503 DATABASE_UNAVAILABLE` |
| GET | `/api/health/live` | No | None | `200 { data: { status: "alive" } }` | `500` only for process-level failure |
| GET | `/api/health/ready` | No | None | `200` if `mongoose.connection.readyState === 1`, DB ping succeeds, and startup `indexesReady === true` | `503 NOT_READY` |

`GET /api/jobs?status=dead` is the DLQ data source; there is no separate DLQ collection or endpoint. For deterministic pagination on `GET /api/jobs`, append `_id: 1` (or `_id: -1` for `createdAt_desc`) as the secondary sort tie-breaker.

### 8.3 Job creation request example

```json
{
  "name": "Generate weekly report",
  "type": "GENERATE_REPORT",
  "payload": {
    "reportName": "Weekly Demo Report",
    "failUntilAttempt": 0,
    "durationMs": 1500
  },
  "priority": 3,
  "maxAttempts": 3,
  "backoffMs": 2000,
  "runAt": "2026-12-15T18:00:00.000Z",
  "idempotencyKey": "demo-report-2026-week-50"
}
```

### 8.4 Handler payload schemas

| Type | Required payload | Optional fields | Validation |
|---|---|---|---|
| `SEND_EMAIL` | `to` (email), `subject` (1–120 chars), `bodyPreview` (1–500 chars) | `durationMs`, `failUntilAttempt` | `to` is format-checked; body is a preview only; handler logs no full body. |
| `GENERATE_REPORT` | `reportName` (1–100 chars) | `durationMs`, `failUntilAttempt` | Returns synthetic `{ reportId, rowsGenerated, format }`. |
| `RESIZE_IMAGE` | `fileName` (1–120 chars), `width` (int 1–4000), `height` (int 1–4000) | `durationMs`, `failUntilAttempt` | Simulates resizing; no file upload or remote URL fetch. |

`durationMs` is an integer bounded to `0–10,000` for demo safety. `failUntilAttempt` is an integer `0–5`; the handler throws while current attempt number is `<=` this value, then succeeds. It must be enabled only in the demo/test payload schema and clearly labelled in UI as a deterministic test option. All handler payload Zod schemas use `.strict()` to reject unknown keys, and top-level `priority` (`1–5`), `maxAttempts` (`1–5`), and `backoffMs` (`100–60,000`) enforce integer bounds. Past `runAt` timestamps are accepted and treated as immediately due (`runAt <= now`).

### 8.5 Common errors

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body/query schema failed (including invalid `sort` values). |
| 400 | `INVALID_ID` | Path ID is not a valid ObjectId. |
| 401 | `UNAUTHENTICATED` | Missing, expired, invalid, or revoked session. |
| 401 | `INVALID_CREDENTIALS` | Login failed. |
| 403 | `FORBIDDEN` | Authenticated but action is disallowed (use sparingly; owner-scoped job reads return 404). |
| 404 | `JOB_NOT_FOUND` | Job missing or not owned by caller. |
| 409 | `EMAIL_ALREADY_EXISTS` | Registration email already exists. |
| 409 | `JOB_NOT_RETRYABLE` | Job is not `dead`. |
| 409 | `IDEMPOTENCY_CONFLICT` | Key exists for this user, but `requestFingerprint` differs. |
| 413 | `PAYLOAD_TOO_LARGE` | Request body or `job.payload` exceeds 16 KiB (`ErrorMiddleware` catches Express `entity.too.large` and maps to this envelope). |
| 429 | `RATE_LIMITED` | Rate limit exceeded (`express-rate-limit` custom `handler` emits this JSON envelope; bypassed only when `RATE_LIMIT_ENABLED=false` in isolated test runs). |
| 500 | `INTERNAL_ERROR` | Unexpected server error. |
| 503 | `NOT_READY` / `DATABASE_UNAVAILABLE` | API is not ready to serve traffic. |

## 9. Authentication and authorization

### Authentication

- Registration validates email and password (10–72 characters to respect `bcryptjs` 72-byte limit, and at least two of four character classes: lowercase, uppercase, digit, symbol), normalizes email, and stores a `bcryptjs` hash (cost factor selected according to current package guidance; verify timing on the development host).
- Login verifies the password and issues a signed JWT with `sub`, `authVersion`, `iat`, and `exp`.
- JWT is stored only in cookie `ql_session` with `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` via `COOKIE_SECURE=true` in HTTPS environments (`COOKIE_SECURE=false` for local HTTP demo). Cookie max-age matches a 12-hour JWT lifetime.
- `/api/auth/me` returns the safe User DTO (`{ id, name, email, createdAt }`).
- Logout clears the cookie and increments `User.authVersion`; middleware compares the token claim with the current user value, invalidating existing tokens.
- Do not store session JWTs in `localStorage` or `sessionStorage`.

### Authorization

There is one role: authenticated user. Every job query and mutation includes `createdBy = req.user.id`. Every event query first proves the associated job belongs to the user. A missing and a foreign-owned job both return `404 JOB_NOT_FOUND`.

### CSRF / origin / proxy controls

During development Vite proxies `/api`. In local `npm run start -w server` mode, Express serves the built SPA on the same origin. For state-changing requests, verify the `Origin` header against `APP_ORIGIN` when present; reject untrusted origins. `SameSite=Lax` is defense in depth, not a substitute for authorization. Do not enable wildcard CORS with credentialed cookies. Configure `app.set('trust proxy', env.TRUST_PROXY)` (`0` locally) so reverse-proxy deployments do not trip `express-rate-limit`'s `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`. When serving the built React SPA in Express 5, use `app.get('/{*splat}', ...)` (not `app.get('*')`) after `/api` routes.

## 10. Worker, queue, and concurrency design

### 10.1 Claiming

Inside a single worker process, `WorkerLoop` claims sequentially per poll tick up to free `WORKER_CONCURRENCY` slots (avoiding intra-process `WriteConflict` storms when multiple slots start together). `ClaimNextJob` uses `findOneAndUpdate()` with filter `{ status: "queued", runAt: { $lte: now } }`, sorted by `priority: -1`, then `createdAt: 1`. In a short MongoDB transaction (`session.withTransaction()` for bounded `TransientTransactionError` retries across concurrent worker processes) it updates the selected document to `active`, increments `attemptsMade`, assigns a new UUID `lockToken`, sets `lockedBy` and `lockedUntil`, sets `startedAt` only if unset (using an aggregation-pipeline update `[{ $set: { ..., startedAt: { $ifNull: ["$startedAt", now] } } }]` or conditional logic), and inserts `JOB_CLAIMED` via `JobEvent.create([doc], { session })`. Never run handler code inside the transaction.

### 10.2 Concurrency

- Default `WORKER_CONCURRENCY=2` per worker process.
- Each slot executes one claimed handler; claims within a single worker tick are sequential while handler execution runs concurrently across slots.
- Multiple worker processes may connect to the same MongoDB database; atomic claiming and lock tokens coordinate ownership.
- Do not assume priority ordering is perfectly fair under continuous high-priority traffic; starvation prevention is Later.

### 10.3 Heartbeat and recovery

- Each active job has `lockedUntil`.
- Heartbeat extends the lease only if the lock token matches and status remains active.
- `LeaseRecovery` runs on an independent timer (`LEASE_RECOVERY_INTERVAL_MS`, default `5000` ms) regardless of whether all `WORKER_CONCURRENCY` claim slots are occupied, locating up to `LEASE_RECOVERY_BATCH_SIZE` (default `20`) active jobs where `lockedUntil <= now`.
- Recovery uses a conditional update inside a short transaction to ensure the lease is still expired (`status: "active"`, `lockedUntil: { $lte: now }`), and inserts `LEASE_EXPIRED` plus either `RETRY_SCHEDULED` or `JOB_MOVED_TO_DLQ`.
- If attempts remain, it transitions to `queued`, clears lock fields, and schedules retry using the same backoff policy. Otherwise it transitions to `dead` and clears lock fields.
- A stale worker's success/failure update includes `status: "active"` and its `lockToken`; if no document matches, it must not overwrite the new owner.

### 10.4 Handler contract

Conceptual signature:

```js
async function handler(payload, context) {
  // context: { jobId, attempt, generation, signal, logger }
  // return a JSON-serializable result <= 16 KiB
}
```

Each handler is registered in `server/src/jobs/registry.js`, validates its own payload, honors `AbortSignal` during simulated delays, and returns bounded JSON. No `eval`, arbitrary imports, shell commands, filesystem paths from users, or remote URL fetching.

### 10.5 Cancellation and timeouts

No user cancellation endpoint exists in the MVP. Handler timeout is enforced with an `AbortController` and `JOB_HANDLER_TIMEOUT_MS` timer. `JobProcessor` must always `clearInterval(heartbeat)` and `clearTimeout(timeoutId)` in a `finally` block. Distinguish abort causes explicitly:

- **Lock-loss abort (`ownershipLost === true`):** Heartbeat failed to extend the lease; abort the handler and exit without writing `JOB_FAILED` or mutating the job.
- **Timeout abort (`timedOut === true`):** `JOB_HANDLER_TIMEOUT_MS` elapsed; abort the handler and persist failure (`JOB_FAILED` + retry or `dead`) guarded by `status: "active"` and `lockToken`.

If an arbitrary handler ignores the signal, the worker still refuses to commit after losing its lock token.

## 11. Caching strategy

No Redis or application cache in MVP. TanStack Query caches frontend responses for navigation and refetches dashboard/job lists every 3–5 seconds while visible. Server responses are derived from MongoDB. Rejected alternative: Redis cache because it adds another service and invalidation work without improving the assessment's core goal.

## 12. Third-party integrations and failure handling

| Integration | MVP use | Failure handling |
|---|---|---|
| Docker single-node `rs0` MongoDB | Primary persistence and queue coordination | API readiness is 503; worker logs and exits non-zero on startup failure; reconnect according to Mongoose policy; do not claim queued work succeeded. |
| Code0 | Development assistance and activity evidence | Record actual usage; independently inspect and test every generated change. |
| Cloud hosting / Render (Post-MVP) | Deferred from MVP | Local live demo + screen recording used instead; worker still handles `SIGTERM`/`SIGINT` cleanly with `WORKER_SHUTDOWN_GRACE_MS`. |
| External email/report/image services | Not used | No external calls in MVP. |

## 13. Error handling, logs, and observability

### API

- `RequestIdMiddleware` generates or validates a request ID.
- `ErrorMiddleware` maps known application errors (`AppError`, Zod errors, Express `entity.too.large` -> `413 PAYLOAD_TOO_LARGE`) to stable HTTP codes and logs unexpected errors with stack trace server-side only.
- Use structured `pino` logs with fields such as `requestId`, `userId`, `jobId`, `workerId`, `eventType`, `durationMs`, `errorCode`.
- Redact `req.headers.authorization`, `cookie`, password fields, JWTs, and secret environment values.

### Worker

Log `worker.started`, `job.claimed`, `job.completed`, `job.failed`, `job.retry_scheduled`, `job.dead`, `job.lease_expired`, `worker.shutdown_started`, and `worker.shutdown_completed`.

### Health checks

- `GET /api/health/live`: process is alive; no database dependency.
- `GET /api/health/ready`: `mongoose.connection.readyState === 1`, DB ping succeeds, and startup `indexesReady === true`; return `503 NOT_READY` otherwise.
- Worker has no public HTTP port; log a startup-ready event and exit non-zero if database/replica-set setup fails.

No dashboards/metrics vendor is required. The UI dashboard uses MongoDB aggregation counts. External metrics/alerts are Later.

## 14. Security threat model

| Threat | Attack path | Mitigation |
|---|---|---|
| Cross-user data exposure | Change a job ID in URL | Owner filter on every query; foreign/missing jobs return same 404. |
| Session theft | XSS or leaked cookie | HttpOnly, Secure in HTTPS deployments, SameSite=Lax, short 12-hour expiry, no token in localStorage, CSP/Helmet. |
| CSRF | Malicious site triggers cookie-auth request | SameSite=Lax, Origin validation on unsafe methods, no wildcard credentialed CORS. |
| Password brute force | Repeated login attempts | Rate limit login/register; bcrypt hash; generic invalid-credential response. |
| NoSQL injection | Crafted filter/operator input | Zod schemas; construct filters from allowlisted enums; never pass user objects directly to Mongoose filters. |
| Arbitrary code execution | User sends handler name/path/code | Fixed handler registry; strict job type enum; no eval/import/shell. |
| Queue denial of service | Huge payloads or job floods | 16 KiB payload limit, rate limits, max page size 100, job type allowlist. |
| Duplicate side effects | Worker crash during an external operation | At-least-once semantics documented; idempotent handlers; idempotency key for enqueue; no real external side effects in MVP. |
| Stale worker writes | Old worker returns after lease expiry | Lock-token compare-and-set on heartbeat and completion/failure. |
| Secret leakage | Logs, Git history, frontend bundle | Environment variables, `.env` ignored, log redaction, no `VITE_` secrets. |

### OWASP Top 10 mapping (practical MVP controls)

| OWASP area | QueueLens control |
|---|---|
| A01 Broken Access Control | Owner scoping on jobs/events; protected retry endpoint. |
| A02 Cryptographic Failures | bcrypt password hashes; HTTP-only cookies; signed JWT. |
| A03 Injection | Zod input validation; allowlisted query fields and handler types; no raw user-defined Mongo filters. |
| A04 Insecure Design | Explicit state machine, lease/token rules, payload limits, at-least-once semantics. |
| A05 Security Misconfiguration | Helmet, strict origin handling, environment-specific cookie flags, no wildcard credentialed CORS. |
| A06 Vulnerable Components | Lockfile, npm audit review, update supported dependencies before submission. |
| A07 Identification and Authentication Failures | bcrypt, rate limits, JWT expiry and `authVersion` revocation. |
| A08 Software and Data Integrity Failures | Lockfile, CI tests, protected `main` branch where available, no untrusted job code. |
| A09 Security Logging and Monitoring Failures | Structured security-relevant logs with redaction and request IDs. |
| A10 Server-Side Request Forgery | MVP handlers do not fetch user-provided URLs or make arbitrary outbound HTTP requests. |

## 15. Scalability and bottleneck analysis

| Potential bottleneck | MVP handling | Trigger for redesign |
|---|---|---|
| Polling load | 1-second claim poll only when a worker has capacity; independent 5-second `LeaseRecovery` sweep. | High idle polling cost or large queue volume. Consider change streams or dedicated queue. |
| MongoDB claim contention | Sequential intra-worker claim, atomic `findOneAndUpdate`, queue index, short transactions (`withTransaction`). | Claim latency or write-conflict rate rises under measured load. Benchmark before scaling. |
| Long-running handlers | Separate worker process, concurrency slots, heartbeat, timeout. | Need per-type concurrency, resource isolation, or long-running workflow orchestration. |
| Large event history | Separate `jobEvents` collection and index; bounded metadata. | Handled in P7b via bounded batched cleanup (`L-004`). |
| Dashboard aggregation | Per-user aggregation on indexed jobs. | Dashboard query becomes slow; consider cached counters/materialized stats. |
| Hot priority queue | Priority 1–5; index/query plan review (note ESR scan on future `runAt` jobs). | High-priority traffic starves low-priority jobs; add aging/fair scheduling. |

Do not publish a throughput claim until a repeatable benchmark is run and the hardware/database tier is recorded.

## 16. Deployment topology and environments

### Environments

| Environment | API | Worker | Database | Secrets |
|---|---|---|---|---|
| Local | `localhost:5000` (dev proxy or `npm run start -w server`) | Separate local process (`npm run dev:worker` / `npm run worker -w server`) | Docker single-node `rs0` MongoDB (`docker-compose.yml`) | `.env` ignored by Git |
| CI | Started by tests | Worker module invoked by integration tests | Docker `mongo:8` service container (`--replSet rs0` + `rs.initiate()`) | CI secrets only if required |

### Local demonstration topology

- Three local processes run concurrently: React/Vite (or Express serving built `client/dist` via `/{*splat}`), Express API (`localhost:5000`), and separate Node.js worker (`npm run dev:worker`).
- When `METRICS_ENABLED=true` (`[DEFAULT ASSUMED]` in `.env.example`; `false` by default in `parseEnv` so isolated unit/integration runs stay decoupled), the worker exposes Prometheus `/metrics` on its own loopback HTTP port (`METRICS_HOST=127.0.0.1`, `METRICS_PORT=9101` `[DEFAULT ASSUMED]`) guarded by `Authorization: Bearer <METRICS_AUTH_TOKEN>` (`crypto.timingSafeEqual`). The public Express API does **not** serve `/metrics`, avoiding shared-memory assumptions between processes and keeping scrapes off public routes.
- Worker metrics emit only allowlisted labels (`type`, `status`, `outcome`, `worker_id` mapped via FNV-1a into `bucket-0`..`bucket-7`), compute `queuelens_queue_depth` via `COUNT_SCAN` (`db.command({ count: 'jobs', query: { status } })`, `totalDocsExamined: 0`), can be scraped and visualized locally with the optional Docker Compose `observability` profile (`prometheus:9090` + provisioned `grafana:3001` via `observability/`), and defer OpenTelemetry distributed tracing to Future Work.
- Both API and worker connect to the same Docker single-node `rs0` MongoDB instance.
- Worker handles `SIGTERM`/`SIGINT`, stops claiming new jobs, and waits up to `WORKER_SHUTDOWN_GRACE_MS` before exiting.
- Paid cloud hosting (e.g., Render Web Service + Background Worker + `render.yaml` + Atlas) is deferred to **Post-MVP / Out of Scope** (`IMPLEMENTATION_PLAN.md` §11); evaluation uses the public GitHub repo, local live run, and screen recording.

### Migration & rollback discipline

- **Application rollback:** Check out the previous passing Git commit and re-run `npm ci && npm run build`. Because `server/scripts/migrate.js` only applies additive/idempotent index or field migrations, rolling back application code does not break existing `users`, `jobs`, or `jobEvents` documents.
- **Database rollback:** Never run destructive down-migrations on user job data in the MVP; if an index causes issues, drop only the newly added index by name via `mongosh`/Compass.

### CI/CD pipeline

GitHub Actions on pull request and push to `main`:

1. Install Node 26 and `npm ci`.
2. Run lint (`npm run lint`).
3. Boot `mongo:8` service container with `--replSet rs0` and initialize `rs.initiate(...)`.
4. Run backend unit and integration tests (`RATE_LIMIT_ENABLED=false npm run test:integration -w server`).
5. Run frontend unit tests.
6. Build React app (`client/dist`).
7. Install Playwright Chromium and execute browser E2E suite (`npm run test:e2e`) against the built production app, Express API, separate worker, and Docker `rs0` MongoDB (`RATE_LIMIT_ENABLED=false`, isolated `queuelens_e2e` database `[DEFAULT ASSUMED]`, `E2E_PORT=5055` `[DEFAULT ASSUMED]`).
8. Upload Playwright traces, screenshots, and videos on workflow failure (`if: failure()`).

## 17. Architecture Decision Records (ADRs)

### ADR-001 — MongoDB is the queue persistence layer

- **Context:** MERN is mandatory and the deadline is 72 hours.
- **Decision:** Store queued jobs in MongoDB and implement claim/retry semantics with atomic document updates.
- **Alternatives rejected:** Redis/BullMQ, RabbitMQ, Kafka. They add infrastructure and move attention away from implementing the queue mechanics.
- **Consequences:** Fewer services and a demonstrable queue engine; the project must carefully test atomic claims, transaction support, polling and indexes. This is not a replacement for a mature queue in production.

### ADR-002 — Run the worker as a separate Node.js process

- **Context:** Job execution must not block HTTP requests and worker crashes must be recoverable.
- **Decision:** Use a separate worker entry point sharing models/services with the API.
- **Alternatives rejected:** Execute jobs inside API request handlers; run worker loop in the same API process. Both couple web latency and worker lifecycle.
- **Consequences:** Local development uses three processes; local live demo and screen recording prove process separation without paid cloud worker hosting.

### ADR-003 — Use polling for the MVP dashboard

- **Context:** The UI needs near-real-time status visibility, but time is limited.
- **Decision:** TanStack Query polls visible dashboard/job screens every 3–5 seconds.
- **Alternatives rejected:** WebSockets/SSE, because they add connection lifecycle and deployment work.
- **Consequences:** Updates are delayed by the poll interval; simple to test and explain.

### ADR-004 — Guarantee at-least-once execution, not exactly-once

- **Context:** A worker can crash after a side effect but before writing completion.
- **Decision:** Use lock tokens, lease expiry and retry, and design handlers to be idempotent.
- **Alternatives rejected:** Claiming exactly-once execution; distributed transactions with external systems.
- **Consequences:** A handler may execute more than once; external side-effect handlers would require idempotency support before production use.

### ADR-005 — Use an HTTP-only cookie for JWT storage

- **Context:** This is a browser-first single-origin application.
- **Decision:** Store a short-lived JWT in an HTTP-only cookie; validate Origin on unsafe requests; revoke by incrementing `authVersion`.
- **Alternatives rejected:** `localStorage` token because JavaScript can read it; external identity provider because it adds setup.
- **Consequences:** Cookie flags and origin checks must be correct; cross-origin deployments need additional CSRF/CORS design.

### ADR-006 — Simulate job handlers

- **Context:** The assignment deadline and budget are constrained; real integrations create credentials and external failure modes.
- **Decision:** Implement deterministic asynchronous handlers for email/report/image examples.
- **Alternatives rejected:** Real SMTP/cloud storage/payment services.
- **Consequences:** The system demonstrates orchestration and failure handling, not delivery to third-party services. The UI and README must label these as simulations.

### ADR-007 — Use one user role and owner-scoped jobs

- **Context:** Team management is not needed to prove the core system.
- **Decision:** All authenticated users can create/manage only their jobs.
- **Alternatives rejected:** Admin/operator/customer roles and organisations.
- **Consequences:** Smaller access-control surface; multi-user collaboration is Later.

---

## 18. Implementation references

- [MongoDB atomicity and transactions](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)
- [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/)
- [Mongoose transactions](https://mongoosejs.com/docs/transactions.html)
- [Express 5 documentation](https://expressjs.com/)
