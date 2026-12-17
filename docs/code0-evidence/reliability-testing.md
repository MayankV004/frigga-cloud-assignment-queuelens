# QueueLens Worker Reliability & Testing Review — Activity 3

**Date:** 2026-12-17
**Tool Used:** Antigravity (stored under `docs/code0-evidence/` per assignment structure)
**Branch:** `code0-audit`

---

## Reliability Areas Audited

| Area | Implementation Reference | Verified Mechanism |
|---|---|---|
| **Concurrent job claiming** | `server/src/workers/claimNextJob.js`, `workerLoop.js` | Sequential per-tick claiming (`concurrency - activeTasks.size` slots); atomic `Job.findOneAndUpdate({ status: 'queued', runAt: { $lte: now } }, pipeline, { sort: { priority: -1, createdAt: 1 }, session })` inside transaction. |
| **Atomic MongoDB updates** | `claimNextJob.js`, `jobProcessor.js`, `jobTransitions.js` | `updatePipeline: true` preserves `startedAt` via `{ $ifNull: ['$startedAt', now] }`; transitions and `JobEvent` writes commit atomically in MongoDB `rs0` transactions. |
| **Lock-token validation** | `jobProcessor.js:119-124,207-213`, `heartbeat.js:14-20` | Every heartbeat renewal, completion, and failure CAS filter requires `{ _id, status: 'active', lockedBy, lockToken }`. Stale workers receive `null` and return `stale_lock`. |
| **Heartbeats** | `server/src/workers/heartbeat.js` | Periodic `extendJobLease` every `JOB_HEARTBEAT_MS` (`5000ms` < `JOB_LEASE_MS` `15000ms`, enforced in `env.js:56-62`). On `false`, invokes `onOwnershipLost` to abort `AbortController` and skip `JOB_FAILED`. |
| **Worker crashes & Lease recovery** | `server/src/workers/leaseRecovery.js`, `workerLoop.js:45-64,166-170` | Independent `recoveryTimer` sweeps `{ status: 'active', lockedUntil: { $lte: now } }` up to `leaseRecoveryBatchSize` regardless of claim-slot saturation, transitioning via `applyFailureOrExpiryTransition` with `LEASE_EXPIRED`. |
| **Exponential backoff** | `server/src/utils/backoff.js`, `jobTransitions.js:26-55` | `min(backoffMs * 2^(attempt - 1), maxBackoffMs)` (`DEFAULT_MAX_BACKOFF_MS = 60_000`). |
| **Retry exhaustion & DLQ** | `server/src/workers/jobTransitions.js:33-41,123-153` | When `attemptsMade >= maxAttempts`, sets `status: 'dead'`, `deadAt: now`, unsets lock fields, and writes `JOB_FAILED` (or `LEASE_EXPIRED`) + `JOB_MOVED_TO_DLQ`. |
| **Manual retry** | `server/src/services/jobService.js:168-251` | Transactional `status: 'dead'` CAS increments `retryGeneration`, resets `attemptsMade: 0`, resets `payload.failUntilAttempt: 0` if present, unsets lock/error/result/timestamps, and writes `MANUAL_RETRY`. |
| **Concurrent idempotency** | `server/src/services/jobService.js:37-128`, `Job.js:132-138` | Unique partial index `{ createdBy: 1, idempotencyKey: 1 }` catches concurrent inserts (`code === 11000`) and resolves to `200` replay (matching `requestFingerprint`) or `409 IDEMPOTENCY_CONFLICT` (mismatch). |
| **Graceful shutdown** | `server/src/workers/shutdown.js`, `workerLoop.js:178-200` | `SIGINT`/`SIGTERM` stops poll, recovery, and retention timers, awaits `activeTasks` up to `shutdownGraceMs`, stops metrics server, and disconnects Mongoose. |

---

## Gaps Identified in Existing Tests

Before this review, `server/tests/integration/` already covered `IT-WRK-01`–`09`, `IT-REL-01`–`09`, `IT-JOB-05`, and index `explain("executionStats")`, **but lacked integration tests for**:
1. **Concurrent idempotency races** (`Promise.all` identical `201 + 200` and conflicting `201 + 409` against `rs0`).
2. **Concurrent manual retry requests** on the same `dead` job (`Promise.all` -> `200 + 409 JOB_NOT_RETRYABLE` and single `MANUAL_RETRY` event).
3. **Multi-attempt capped exponential backoff** across consecutive retries (`attempt 1` → `attempt 2` → `attempt 3` with `maxBackoffMs` cap).
4. **Successful heartbeat lease renewal** preventing `recoverExpiredLeases()` from prematurely expiring a job running longer than `leaseMs`.
5. **Stale `lockToken` rejection on the handler failure path** (confirming `stale_lock` without writing `JOB_FAILED`).

---

## New Reliability Integration Tests Added

- `server/tests/integration/retryAndDlq.test.js`:
  - `handles concurrent idempotency requests atomically (201+200 replay and 201+409 conflict)`
  - `allows only one concurrent manual retry on a dead job (200 + 409)`
  - `applies capped multi-attempt exponential backoff across consecutive retries`
- `server/tests/integration/leaseRecovery.test.js`:
  - `renews active lease via heartbeat so LeaseRecovery does not expire long-running job`
- `server/tests/integration/workerClaim.test.js`:
  - `rejects stale lockToken on failure path without writing JOB_FAILED or overwriting new owner`
