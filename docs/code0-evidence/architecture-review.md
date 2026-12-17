# QueueLens Architecture Review — Activity 1

**Date:** 2026-12-17
**Tool Used:** Antigravity (Code0 audit evidence directory)
**Branch:** `code0-audit`

---

## Complete Job Lifecycle Trace

### 1. React Frontend: CreateJobDialog → API Request

| Step | File | Function/Component | Data Flow |
|------|------|-------------------|-----------|
| 1.1 | `client/src/features/jobs/CreateJobDialog.jsx` | `CreateJobDialog` component | User fills form (name, type, payload fields, priority, maxAttempts, backoffMs, runAt, idempotencyKey, durationMs, failUntilAttempt) |
| 1.2 | `client/src/features/jobs/CreateJobDialog.jsx` | `buildAndValidateRequest()` | Validates all fields client-side; returns `{ errors, body }` or `{ errors: null, body }` |
| 1.3 | `client/src/features/jobs/jobsApi.js` | `createJob(payload)` | Calls `apiRequest('/jobs', { method: 'POST', body })` |
| 1.4 | `client/src/lib/apiClient.js` | `apiRequest(path, options)` | Sends `fetch` with credentials: 'same-origin', JSON body; normalizes errors to `ApiClientError` |

### 2. Express API: Route → Middleware → Validation → Controller

| Step | File | Function | Data Flow |
|------|------|----------|-----------|
| 2.0 | `server/src/app.js` | `createApp()` | Applies `helmet()`, `requestId`, `express.json({ limit: '64kb' })`, `cookieParser()`, and `createRequireSameOrigin(env)` to `/api/*` |
| 2.1 | `server/src/routes/jobRoutes.js` | `createJobRouter()` | Mounts `POST /` with middleware chain: `authenticate` → `jobCreateLimiter` → `validate({ body: createJobSchema })` → `asyncHandler(controller.create)` |
| 2.2 | `server/src/middleware/authenticate.js` | `createAuthenticate()` | Verifies HttpOnly cookie JWT via `verifySessionToken()`, sets `req.user` |
| 2.3 | `server/src/middleware/rateLimiters.js` | `createRateLimiters()` | Applies IP-based rate limiting via `express-rate-limit` (`60` req / `60s` on job creation, `20` req / `15m` on auth) |
| 2.4 | `server/src/schemas/jobSchemas.js` | `createJobSchema` (Zod) | Validates: `name` (3–120), `type` (enum), `payload` (record), `priority` (1–5), `runAt` (ISO datetime with offset), `maxAttempts` (1–5), `backoffMs` (100–60000), `idempotencyKey` (1–128) |
| 2.5 | `server/src/controllers/jobController.js` | `createJobController().create()` | Calls `jobService.createJob({ userId: req.user.id, input: req.validated.body, maxPayloadBytes: env.JOB_MAX_PAYLOAD_BYTES })`; returns `201` (or `200` if replayed) |

### 3. Job Service: Business Logic + MongoDB Transaction

| Step | File | Function | Data Flow |
|------|------|----------|-----------|
| 3.1 | `server/src/services/jobService.js` | `createJob()` | Entry point |
| 3.2 | `server/src/schemas/handlerSchemas.js` | `assertWithinPayloadLimit()` + `validateHandlerPayload()` | Validates payload size ≤ 16 KiB; validates against type-specific schema (SEND_EMAIL, GENERATE_REPORT, RESIZE_IMAGE) |
| 3.3 | `server/src/utils/requestFingerprint.js` | `computeJobRequestFingerprint()` | If idempotencyKey provided, computes SHA-256 of canonical job parameters (excludes defaulted runAt) |
| 3.4 | `server/src/models/Job.js` | `Job.findOne({ createdBy, idempotencyKey })` | Checks for existing job with same user + idempotency key |
| 3.5 | `server/src/services/jobService.js` | `resolveIdempotentMatch()` | If fingerprint matches → return `{ job: toJobDto(existing), replayed: true }`; if differs → 409 IDEMPOTENCY_CONFLICT |
| 3.6 | `server/src/services/jobService.js` | `mongoose.startSession()` + `session.withTransaction()` | **MongoDB transaction begins** |
| 3.7 | `server/src/models/Job.js` | `Job.create([{ ...jobDoc }], { session })` | Creates Job document: status='queued', priority, maxAttempts, backoffMs, runAt, idempotencyKey, requestFingerprint |
| 3.8 | `server/src/services/eventService.js` | `recordJobEvent({ jobId, userId, eventType: 'JOB_CREATED', message, attempt: 0, generation: 0, metadata: { type, priority } }, { session })` | Creates JobEvent document atomically in same transaction |
| 3.9 | `server/src/services/jobService.js` | `session.endSession()` | Transaction commits; returns `{ job: toJobDto(createdJob), replayed: false }` |

### 4. MongoDB Models & Indexes

| Model | Key Fields | Indexes |
|-------|-----------|---------|
| `User` (`server/src/models/User.js`) | `_id`, `name`, `email`, `passwordHash` (`select: false`), `authVersion`, `createdAt`, `updatedAt` | Unique `{ email: 1 }` |
| `Job` (`server/src/models/Job.js`) | `_id`, `createdBy`, `name`, `type`, `payload`, `status`, `priority`, `runAt`, `attemptsMade`, `maxAttempts`, `backoffMs`, `retryGeneration`, `idempotencyKey`, `requestFingerprint` (`select: false`), `lockedBy`, `lockToken` (`select: false`), `lockedUntil`, `lastError`, `result`, `startedAt`, `completedAt`, `deadAt`, `createdAt`, `updatedAt` | `createdBy+createdAt`, `createdBy+status+createdAt`, `status+priority+createdAt+runAt`, `status+lockedUntil`, **unique partial: `createdBy+idempotencyKey`**, `completedAt` (partial), `deadAt+updatedAt` (partial), `createdAt` (partial on `idempotencyKey`) |
| `JobEvent` (`server/src/models/JobEvent.js`) | `_id`, `jobId`, `userId`, `eventType`, `message`, `attempt`, `generation`, `metadata`, `createdAt` | `jobId+createdAt+_id`, `userId+createdAt` |

### 5. Background Worker: Claim → Execute → Complete/Fail

| Step | File | Function | Data Flow |
|------|------|----------|-----------|
| 5.1 | `server/src/workers/worker.js` | `startWorker()` → `createWorkerLoop()` | Worker starts; creates loop with concurrency, poll interval, lease config |
| 5.2 | `server/src/workers/workerLoop.js` | `createWorkerLoop().runTick()` | Called every `pollIntervalMs`; for each free slot, calls `claimNextJob()` |
| 5.3 | `server/src/workers/claimNextJob.js` | `claimNextJob({ workerId, leaseMs, now })` | **Atomic claim transaction**: `Job.findOneAndUpdate({ status: 'queued', runAt: { $lte: now } }, [{ $set: { status: 'active', lockedBy: workerId, lockToken: uuid, lockedUntil: now+leaseMs, attemptsMade: $add: ['$attemptsMade', 1], startedAt: $ifNull: ['$startedAt', now] } }], { sort: { priority: -1, createdAt: 1 }, returnDocument: 'after', updatePipeline: true, session })` → returns claimed job or null |
| 5.4 | `server/src/services/eventService.js` | `recordJobEvent({ jobId, userId, eventType: 'JOB_CLAIMED', message, attempt, generation, metadata: { workerId } }, { session })` | Records CLAIMED event in same transaction |
| 5.5 | `server/src/workers/jobProcessor.js` | `processClaimedJob(job, { workerId, leaseMs, heartbeatMs, handlerTimeoutMs, maxPayloadBytes, metrics, logger, nowFn })` | **Executes handler outside transaction** with: heartbeat (renews lease), timeout guard (abort controller), abort signal passed to handler |
| 5.6 | `server/src/jobs/registry.js` | `getHandler(job.type)` | Returns handler function from `HANDLER_REGISTRY`: SEND_EMAIL → `sendEmailHandler`, GENERATE_REPORT → `generateReportHandler`, RESIZE_IMAGE → `resizeImageHandler` |
| 5.7 | `server/src/jobs/handlers/*.js` | Handler functions | Execute simulated work (`waitWithAbort`), check `maybeThrowDemoFailure(payload, attempt)`, return result object |
| 5.8 | `server/src/workers/jobProcessor.js` | Success path: `Job.findOneAndUpdate({ _id, status: 'active', lockedBy, lockToken }, { $set: { status: 'completed', result, completedAt }, $unset: { lockedBy, lockToken, lockedUntil, lastError } }, { returnDocument: 'after', session })` + `recordJobEvent(JOB_COMPLETED)` | Atomic completion with lock-token CAS |
| 5.9 | `server/src/workers/jobProcessor.js` | Failure path: `applyFailureOrExpiryTransition({ filter: { _id, status: 'active', lockedBy, lockToken }, job, now, reasonEventType: 'JOB_FAILED', reasonMessage, errorMessage, metadata, maxBackoffMs, session })` | Computes retry vs DLQ via `resolveFailureOutcome()`; updates status to 'queued' (retry) or 'dead' (DLQ); records JOB_FAILED + RETRY_SCHEDULED or JOB_MOVED_TO_DLQ |
| 5.10 | `server/src/workers/jobTransitions.js` | `resolveFailureOutcome({ attemptsMade, maxAttempts, backoffMs, maxBackoffMs, now })` | If attempts remain: returns `{ nextStatus: 'queued', delayMs: exponential backoff, nextRunAt: now+delayMs }`; else: `{ nextStatus: 'dead', delayMs: 0 }` |
| 5.11 | `server/src/utils/backoff.js` | `calculateRetryDelayMs({ attempt, backoffMs, maxBackoffMs })` | `min(backoffMs * 2^(attempt-1), maxBackoffMs)` |

### 6. Frontend Update: Polling / Query Invalidation

| Step | File | Function | Data Flow |
|------|------|----------|-----------|
| 6.1 | `client/src/features/jobs/CreateJobDialog.jsx` | `mutation.onSuccess` | Calls `qc.invalidateQueries({ queryKey: queryKeys.jobs.all })` + `qc.invalidateQueries({ queryKey: queryKeys.dashboard.stats })` |
| 6.2 | `client/src/features/jobs/JobsPage.jsx`, `DLQPage.jsx`, `DashboardPage.jsx` | `useQuery` (`refetchInterval: 5000`) | Polls `/api/jobs` and `/api/dashboard/stats` every `5000ms` |
| 6.3 | `client/src/features/jobs/JobDetailsPage.jsx` | `useQuery` (`refetchInterval: 3000` while `queued`/`active`) | Polls `/api/jobs/:id` and `/api/jobs/:id/events`; invalidates events whenever `job.updatedAt` changes |
| 6.4 | `server/src/controllers/jobController.js` | `list()`, `getById()`, `listEvents()` | Returns jobs/events scoped to `req.user.id` |
| 6.5 | `client/src/lib/jobStatus.js` | `JOB_STATUS_MAP` | Maps status to display labels, badge tones, and icons |

---

## Feature-to-File Mapping Table

| Feature | Primary Files | Supporting Files |
|---------|---------------|------------------|
| **Job Creation UI** | `client/src/features/jobs/CreateJobDialog.jsx` | `client/src/components/ui/*`, `client/src/lib/formatters.js`, `client/src/hooks/useToast.js` |
| **Job Creation API** | `server/src/routes/jobRoutes.js`, `server/src/controllers/jobController.js` | `server/src/schemas/jobSchemas.js`, `server/src/middleware/validate.js` |
| **Job Business Logic** | `server/src/services/jobService.js` | `server/src/schemas/handlerSchemas.js`, `server/src/utils/requestFingerprint.js` |
| **Job Persistence (MongoDB)** | `server/src/models/Job.js`, `server/src/models/JobEvent.js` | `server/src/config/database.js` |
| **Event Recording** | `server/src/services/eventService.js` | `server/src/models/JobEvent.js` |
| **Worker Process** | `server/src/workers/worker.js` | `server/src/config/env.js`, `server/src/metrics/workerMetrics.js` |
| **Worker Loop & Concurrency** | `server/src/workers/workerLoop.js` | `server/src/workers/heartbeat.js`, `server/src/workers/leaseRecovery.js`, `server/src/workers/shutdown.js` |
| **Atomic Job Claim** | `server/src/workers/claimNextJob.js` | `server/src/models/Job.js`, `server/src/services/eventService.js` |
| **Handler Execution** | `server/src/workers/jobProcessor.js` | `server/src/jobs/registry.js`, `server/src/jobs/handlers/*.js`, `server/src/jobs/handlers/handlerUtils.js` |
| **Handler Payload Validation** | `server/src/schemas/handlerSchemas.js` | `server/src/utils/AppError.js` |
| **Retry / DLQ Logic** | `server/src/workers/jobTransitions.js` | `server/src/utils/backoff.js`, `server/src/models/Job.js` |
| **Lease Recovery** | `server/src/workers/leaseRecovery.js` | `server/src/models/Job.js`, `server/src/services/eventService.js` |
| **Metrics (Prometheus)** | `server/src/metrics/workerMetrics.js`, `server/src/metrics/metricsServer.js` | `server/src/workers/worker.js` |
| **Authentication** | `server/src/middleware/authenticate.js`, `server/src/services/authService.js` | `server/src/controllers/authController.js`, `server/src/schemas/authSchemas.js` |
| **Origin Validation (CSRF)** | `server/src/middleware/requireSameOrigin.js` | `server/src/app.js` |
| **Rate Limiting** | `server/src/middleware/rateLimiters.js` | `server/src/app.js` |
| **Job Listing UI** | `client/src/features/jobs/JobsPage.jsx` | `client/src/features/jobs/jobsApi.js`, `client/src/lib/queryKeys.js` |
| **Job Details UI** | `client/src/features/jobs/JobDetailsPage.jsx` | `client/src/features/jobs/jobsApi.js`, `client/src/lib/jobStatus.js` |
| **DLQ UI** | `client/src/features/jobs/DLQPage.jsx` | `client/src/features/jobs/RetryConfirmationDialog.jsx` |
| **Dashboard UI** | `client/src/features/dashboard/DashboardPage.jsx` | `client/src/features/dashboard/dashboardApi.js` |
| **Retry API** | `server/src/routes/jobRoutes.js`, `server/src/controllers/jobController.js` | `server/src/services/jobService.js` (manualRetryJob) |
| **Retention Cleanup** | `server/src/services/retentionService.js` | `server/src/workers/workerLoop.js` |

---

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User
    participant React as CreateJobDialog
    participant API as Express API
    participant Auth as Auth Middleware
    participant Validator as Zod Validator
    participant JobService as jobService.createJob
    participant MongoDB as MongoDB (rs0)
    participant JobEvent as JobEvent Collection
    participant Worker as Background Worker
    participant Claim as claimNextJob
    participant Processor as jobProcessor
    participant Handler as Job Handler
    participant Retry as jobTransitions
    participant UI as Frontend (TanStack Query)

    User->>React: Fills form, clicks "Create job"
    React->>React: buildAndValidateRequest() - client validation
    alt Validation fails
        React->>User: Shows field errors
    else Validation passes
        React->>API: POST /api/jobs (with session cookie)
        API->>Auth: authenticate (verify JWT cookie)
        alt Auth fails
            API->>React: 401 UNAUTHENTICATED
        else Auth ok
            API->>Validator: validate(body: createJobSchema)
            alt Schema invalid
                API->>React: 400 VALIDATION_ERROR
            else Schema valid
                API->>JobService: createJob({ userId, input, maxPayloadBytes })
                JobService->>JobService: assertWithinPayloadLimit + validateHandlerPayload
                JobService->>JobService: computeJobRequestFingerprint (if idempotencyKey)
                JobService->>MongoDB: findOne({ createdBy, idempotencyKey })
                alt Idempotent replay
                    JobService->>API: 200 { job, replayed: true }
                else New job
                    JobService->>MongoDB: startSession()
                    JobService->>MongoDB: session.withTransaction()
                    JobService->>MongoDB: Job.create([jobDoc], { session })
                    JobService->>JobEvent: recordJobEvent(JOB_CREATED, { session })
                    JobService->>MongoDB: commit transaction
                    JobService->>API: 201 { job, replayed: false }
                    API->>React: Returns created job
                    React->>UI: invalidateQueries (jobs.all, dashboard.stats)
                    React->>User: Toast "Job queued"
                end
            end
        end
    end

    Note over Worker: Independent process - polls MongoDB
    Worker->>Worker: createWorkerLoop().start()
    loop Every pollIntervalMs
        Worker->>Claim: claimNextJob({ workerId, leaseMs })
        Claim->>MongoDB: startSession()
        Claim->>MongoDB: session.withTransaction()
        Claim->>MongoDB: Job.findOneAndUpdate({ status:'queued', runAt<=$now }, atomic update pipeline, { sort:{priority:-1,createdAt:1}, session })
        alt Job claimed
            Claim->>JobEvent: recordJobEvent(JOB_CLAIMED, { session })
            Claim->>MongoDB: commit transaction
            Claim->>Worker: Returns claimed job
            Worker->>Processor: processClaimedJob(job, { workerId, leaseMs, heartbeatMs, handlerTimeoutMs })
            Processor->>Processor: startHeartbeat() - renews lease every heartbeatMs
            Processor->>Processor: setTimeout(handlerTimeoutMs) - abort guard
            Processor->>Handler: getHandler(job.type)(payload, { jobId, attempt, generation, signal })
            Handler->>Handler: waitWithAbort(durationMs, signal) + maybeThrowDemoFailure()
            alt Handler succeeds
                Handler->>Processor: Returns result
                Processor->>Processor: assertWithinPayloadLimit(result)
                Processor->>MongoDB: startSession()
                Processor->>MongoDB: session.withTransaction()
                Processor->>MongoDB: Job.findOneAndUpdate({ _id, status:'active', lockedBy, lockToken }, { $set:{status:'completed',result,completedAt}, $unset:{lockedBy,lockToken,lockedUntil,lastError} }, { session })
                Processor->>JobEvent: recordJobEvent(JOB_COMPLETED, { session })
                Processor->>MongoDB: commit transaction
                Processor->>Worker: { status: 'completed', job }
            else Handler fails/times out
                Processor->>Processor: ownershipLost? (heartbeat failed)
                Processor->>MongoDB: startSession()
                Processor->>MongoDB: session.withTransaction()
                Processor->>Retry: applyFailureOrExpiryTransition({ filter:{_id,status:'active',lockedBy,lockToken}, job, now, JOB_FAILED, ... })
                Retry->>Retry: resolveFailureOutcome({ attemptsMade, maxAttempts, backoffMs, maxBackoffMs })
                alt Attempts remain
                    Retry->>MongoDB: Job.findOneAndUpdate({filter}, { $set:{status:'queued',lastError,runAt:nextRunAt}, $unset:{lockedBy,lockToken,lockedUntil} }, { session })
                    Retry->>JobEvent: recordJobEvent(JOB_FAILED, { session })
                    Retry->>JobEvent: recordJobEvent(RETRY_SCHEDULED, { session })
                else Exhausted
                    Retry->>MongoDB: Job.findOneAndUpdate({filter}, { $set:{status:'dead',lastError,deadAt}, $unset:{lockedBy,lockToken,lockedUntil} }, { session })
                    Retry->>JobEvent: recordJobEvent(JOB_FAILED, { session })
                    Retry->>JobEvent: recordJobEvent(JOB_MOVED_TO_DLQ, { session })
                end
                Retry->>MongoDB: commit transaction
                Processor->>Worker: { status: 'retry_scheduled' or 'dead', job }
            end
        else No job due
            Claim->>Worker: Returns null
        end
    end

    Note over UI: Frontend polls/invalidates
    UI->>API: GET /api/jobs (or /api/jobs/:id/events)
    API->>Auth: authenticate
    API->>JobService: listJobs / getJobById / listJobEvents
    JobService->>MongoDB: Query (scoped to userId)
    JobService->>API: Returns DTOs
    API->>UI: JSON response
    UI->>User: Updated job list / status / events
```

---

## Architectural Observations

### Strengths
1. **Clean separation of concerns**: API layer (routes/controllers) → Service layer (business logic) → Data layer (Mongoose models). Worker is a completely separate OS process (`server/src/workers/worker.js`).
2. **Transactional integrity**: Job creation, atomic job claim, completion/failure transitions, lease recovery, manual retry, and retention cleanup all use MongoDB multi-document transactions on `rs0`, keeping `Job` and `JobEvent` consistent.
3. **At-least-once delivery with lease-based locking**: Workers claim jobs atomically with `lockToken` + `lockedUntil`; stale lock tokens cannot commit completions, failures, or heartbeats.
4. **Independent lease recovery**: `LeaseRecovery` runs on its own interval (`leaseRecoveryIntervalMs`) in `workerLoop.js` decoupled from claim-slot availability, preventing recovery starvation when `activeTasks.size === concurrency`.
5. **Idempotency with canonical fingerprint**: `idempotencyKey` + `requestFingerprint` (plus unique partial index `{ createdBy: 1, idempotencyKey: 1 }`) prevents duplicate jobs even under concurrent requests.
6. **Exponential backoff with cap**: `calculateRetryDelayMs` uses `min(backoffMs * 2^(attempt-1), maxBackoffMs)` — prevents runaway delays.
7. **Observable worker**: Heartbeat renews lease; Prometheus metrics on separate loopback HTTP server (`127.0.0.1:9101`) with `timingSafeEqual` bearer auth and bounded label allowlist; structured JSON logging via Pino.
8. **Handler isolation**: Handlers are pure functions with `AbortSignal` support; no user-supplied code execution; Zod `.strict()` schema-validated payloads.
9. **Per-user ownership enforced**: All queries filter by `createdBy: req.user.id`; partial and ESR indexes optimize common queries.
10. **Graceful shutdown**: Worker stops accepting new claims, waits for active tasks up to `shutdownGraceMs`, stops the metrics server, and disconnects Mongoose before exiting.

### Areas for Improvement / Technical Debt
1. **No WebSocket/SSE for real-time updates**: Frontend relies on 3s/5s polling and TanStack Query invalidation (documented as `L-001` in backlog).
2. **Handler timeout is fixed** (`JOB_HANDLER_TIMEOUT_MS=30000`); not configurable per job type or per job.
3. **No job cancellation API** (`L-003` backlog).
4. **Single worker concurrency cap** — no per-type concurrency caps (`L-006`).
5. **IP-only rate limiter on job creation**: `jobCreateLimiter` keys by IP rather than authenticated `req.user.id`, which can affect users sharing a NAT.
6. **Metrics endpoint only on worker**: API process has no `/metrics`; Prometheus scrapes only the worker port.
7. **Transaction boilerplate repetition**: `mongoose.startSession()` + `withTransaction` + `endSession()` is repeated across 7 backend call sites (addressed in Activity 5 refactoring).

---

## Tool & Verification Notes

- **Tool used:** Antigravity (local repository inspection inside `/home/streamliner/frigga-cloud`, stored under `docs/code0-evidence/` per assignment structure).
- **Verification:** Every file path, function/symbol name, index definition, and lifecycle step above was verified directly against the checked-out source files in `client/src/` and `server/src/`. No production code was modified during Activity 1.
- Tracing the complete job lifecycle from React CreateJobDialog through Express API, MongoDB transactions, worker claim, handler execution, and completion/failure/retry/DLQ paths
- No specialist agents were available; all analysis was done manually using CodeZero's file tools and git tools
- Output saved to `docs/code0-evidence/architecture-review.md`

**Files inspected during this activity:** 30+ files across client/src, server/src (routes, controllers, services, models, workers, middleware, schemas, jobs, utils, config)
**Files modified:** None (read-only activity)
**Branch:** code0-audit