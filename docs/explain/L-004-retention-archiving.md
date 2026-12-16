# Explain-Back Note: Retention and Archiving (`L-004`)

## 1. How It Works

QueueLens bounds collection growth using a **bounded batched cleanup service** (`server/src/services/retentionService.js`) supported by three partial MongoDB indexes synced via `server/scripts/migrate.js`:
- **Completed jobs (`RETENTION_COMPLETED_DAYS=30` `[DEFAULT ASSUMED]`):** Matches `{ status: 'completed', completedAt: { $lte: cutoff } }` using partial index `{ completedAt: 1 }` (`partialFilterExpression: { status: 'completed' }`).
- **Dead jobs (`RETENTION_DEAD_DAYS=90` `[DEFAULT ASSUMED]`):** Uses `deadAt` (recorded on `dead` transitions and cleared on manual retry) with an `updatedAt` fallback for pre-migration documents, backed by partial index `{ deadAt: 1, updatedAt: 1 }` (`partialFilterExpression: { status: 'dead' }`).
- **Atomic Job + JobEvent removal:** Each batch (`RETENTION_BATCH_SIZE=100` `[DEFAULT ASSUMED]`) opens a short `rs0` transaction, re-confirms terminal status inside the transaction, deletes `JobEvent`s (`{ jobId: { $in: terminalIds } }`) and parent `Job`s together, and pauses `RETENTION_BATCH_PAUSE_MS` (`50 ms` `[DEFAULT ASSUMED]`) before the next batch.
- **24-hour idempotency expiry (`RETENTION_IDEMPOTENCY_HOURS=24` `[DEFAULT ASSUMED]`):** Matches `{ idempotencyKey: { $type: 'string' }, createdAt: { $lte: cutoff } }` using partial index `{ createdAt: 1 }` (`partialFilterExpression: { idempotencyKey: { $type: 'string' } }`) and `$unset`s `idempotencyKey` and `requestFingerprint` without deleting `queued`, `active`, or recent terminal jobs.
- Cleanup runs periodically in `WorkerLoop` (`RETENTION_INTERVAL_MS=3600000` `[DEFAULT ASSUMED]`, cleared cleanly on `SIGTERM`) and on demand via `npm run retention`.

## 2. Why This Design Over Alternatives

- **Batched transactional cleanup vs. MongoDB TTL indexes:** MongoDB TTL indexes cannot delete `Job` and `JobEvent` documents atomically across collections (risking orphaned events or prematurely deleting early events on long-delayed/retried jobs), and TTL indexes delete entire documents—making 24-hour `idempotencyKey` expiration impossible without violating the rule never to delete `queued`/`active` jobs.
- **Partial indexes vs. unindexed scans or modifying claim indexes:** Scoping retention indexes strictly to `status: 'completed'`, `status: 'dead'`, or `idempotencyKey: { $type: 'string' }` keeps write amplification minimal and prevents the MongoDB planner from ever choosing a retention index for `claimNextJob` (`status: 'queued'`).

## 3. What Can Go Wrong

- **Concurrent manual retry during dead-job cleanup:** If a user retries a 91-day-old `dead` job right as cleanup reads candidate IDs, re-verifying `{ status: { $in: ['completed', 'dead'] } }` inside the `rs0` transaction ensures `WriteConflict` / filter mismatch aborts that job's delete without losing events.
- **Large historical backlog:** `maxBatchesPerPhase` (`500` batches = `50,000` docs/pass) bounds individual passes; repeated scheduled/CLI runs drain backlogs safely without long DB stalls.

## 4. Interview Q&A

**Q1: Why didn't you use MongoDB's built-in `expireAfterSeconds` TTL index on `jobs` and `jobEvents`?**  
TTL indexes operate independently per collection on a ~60s background thread without multi-document coordination—deleting a `Job` without its `JobEvent`s leaves orphans, putting a TTL on `JobEvent.createdAt` would delete `JOB_CREATED` history on a delayed or manually retried job while the job is still active, and TTL cannot unset `idempotencyKey` at 24h without deleting live jobs.

**Q2: How do you guarantee a `queued` or `active` job is never deleted even under race conditions?**  
Every cleanup query explicitly filters `status: 'completed'` or `status: 'dead'`, re-queries inside a MongoDB snapshot transaction with `status: { $in: ['completed', 'dead'] }` before `deleteMany`, and `idempotencyKey` expiration uses `updateMany(..., { $unset })` rather than deletion.

**Q3: How do you prove adding retention indexes didn't degrade `claimNextJob`?**  
By scoping all three new indexes with `partialFilterExpression` (`completed`, `dead`, or `idempotencyKey: { $type: 'string' }`) and running `explain("executionStats")` on the exact `claimNextJob` query before and after `migrate.js`, verifying it still uses `IXSCAN` on `status_1_priority_-1_createdAt_1_runAt_1` with `inMemorySort: false`.
