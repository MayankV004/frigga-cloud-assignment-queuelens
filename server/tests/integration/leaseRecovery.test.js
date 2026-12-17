import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
import { User } from '../../src/models/User.js';
import { claimNextJob } from '../../src/workers/claimNextJob.js';
import { extendJobLease } from '../../src/workers/heartbeat.js';
import { processClaimedJob } from '../../src/workers/jobProcessor.js';
import { recoverExpiredLeases } from '../../src/workers/leaseRecovery.js';
import { registerShutdownHandlers } from '../../src/workers/shutdown.js';
import { createWorkerLoop } from '../../src/workers/workerLoop.js';
import {
  clearTestCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from '../setup/database.js';

async function createSeedUser() {
  return User.create({
    name: 'Lease Test User',
    email: 'lease@example.test',
    passwordHash: '$2b$10$examplehashvalue',
  });
}

describe('Lease recovery, heartbeat, lock-loss abort, and shutdown integration', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('IT-REL-05: recovers expired active lease when attempts remain even while WorkerLoop claim slots are full', async () => {
    const user = await createSeedUser();
    const t0 = new Date('2026-12-16T02:00:00.000Z');

    // Fill slot 1 with a long-running job (concurrency = 1)
    await Job.create({
      createdBy: user._id,
      name: 'Slot filler job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Filler', durationMs: 400 },
      runAt: t0,
    });

    // Abandoned active job whose lease expired
    const expiredJob = await Job.create({
      createdBy: user._id,
      name: 'Abandoned active job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Abandoned', durationMs: 10 },
      status: 'active',
      attemptsMade: 1,
      maxAttempts: 3,
      backoffMs: 2000,
      lockedBy: 'crashed-worker',
      lockToken: 'crashed-token',
      lockedUntil: new Date(t0.getTime() - 1000),
      startedAt: new Date(t0.getTime() - 20000),
    });

    const loop = createWorkerLoop({
      workerId: 'healthy-worker',
      concurrency: 1,
      pollIntervalMs: 50,
      leaseMs: 15000,
      heartbeatMs: 5000,
      leaseRecoveryIntervalMs: 40,
      leaseRecoveryBatchSize: 20,
      handlerTimeoutMs: 5000,
      maxPayloadBytes: 16384,
      shutdownGraceMs: 2000,
      nowFn: () => t0,
    });

    // Claim slot 1 so claim capacity is full (activeCount === 1 === concurrency)
    await loop.runTick();
    expect(loop.getActiveCount()).toBe(1);

    // Independent recovery pass still recovers expiredJob while claim slots are full
    const recoveryResult = await loop.runRecoveryPass();
    await loop.stop();

    expect(recoveryResult.recovered).toBe(1);
    expect(recoveryResult.requeued).toBe(1);

    const reloaded = await Job.findById(expiredJob._id)
      .select('+lockToken')
      .lean();
    expect(reloaded.status).toBe('queued');
    expect(reloaded.runAt.toISOString()).toBe(
      new Date(t0.getTime() + 2000).toISOString()
    );
    expect(reloaded.lockedBy).toBeUndefined();
    expect(reloaded.lockToken).toBeUndefined();
    expect(reloaded.lockedUntil).toBeUndefined();

    const events = await JobEvent.find({ jobId: expiredJob._id })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    expect(events.map((e) => e.eventType)).toEqual([
      'LEASE_EXPIRED',
      'RETRY_SCHEDULED',
    ]);
  });

  it('IT-REL-06: moves expired active lease to dead after final attempt', async () => {
    const user = await createSeedUser();
    const now = new Date('2026-12-16T03:00:00.000Z');

    const exhaustedJob = await Job.create({
      createdBy: user._id,
      name: 'Final attempt expired',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'DeadLease' },
      status: 'active',
      attemptsMade: 3,
      maxAttempts: 3,
      lockedBy: 'crashed-worker',
      lockToken: 'crashed-token-final',
      lockedUntil: new Date(now.getTime() - 5000),
    });

    const summary = await recoverExpiredLeases({ now });
    expect(summary).toEqual({
      scanned: 1,
      recovered: 1,
      requeued: 0,
      deadLettered: 1,
    });

    const reloaded = await Job.findById(exhaustedJob._id).lean();
    expect(reloaded.status).toBe('dead');

    const events = await JobEvent.find({ jobId: exhaustedJob._id })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    expect(events.map((e) => e.eventType)).toEqual([
      'LEASE_EXPIRED',
      'JOB_MOVED_TO_DLQ',
    ]);
  });

  it('IT-REL-07: old worker heartbeat fails after reclaim and aborts without writing JOB_FAILED', async () => {
    const user = await createSeedUser();
    const t0 = new Date('2026-12-16T04:00:00.000Z');

    const job = await Job.create({
      createdBy: user._id,
      name: 'Split-brain heartbeat test',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'SplitBrain', durationMs: 300 },
      maxAttempts: 3,
      runAt: t0,
    });

    // Old worker claims job
    const oldClaim = await claimNextJob({
      workerId: 'worker-old',
      leaseMs: 100,
      now: t0,
    });

    // Simulate lease expiry & recovery + reclaim by worker-new while worker-old is still running
    const tExpired = new Date(t0.getTime() + 200);
    await recoverExpiredLeases({ now: tExpired });
    const tReclaim = new Date(tExpired.getTime() + 5000);
    const newClaim = await claimNextJob({
      workerId: 'worker-new',
      leaseMs: 15000,
      now: tReclaim,
    });
    expect(newClaim.lockToken).not.toBe(oldClaim.lockToken);

    // Direct heartbeat check from old worker fails
    const extended = await extendJobLease({
      jobId: oldClaim._id,
      workerId: 'worker-old',
      lockToken: oldClaim.lockToken,
      leaseMs: 15000,
      now: tReclaim,
    });
    expect(extended).toBe(false);

    // Old worker running processClaimedJob with short heartbeat detects ownership loss, aborts, and writes NO JOB_FAILED
    const oldOutcome = await processClaimedJob(oldClaim, {
      workerId: 'worker-old',
      leaseMs: 1000,
      heartbeatMs: 25,
      handlerTimeoutMs: 5000,
    });

    expect(oldOutcome.status).toBe('ownership_lost');

    const currentJob = await Job.findById(job._id).select('+lockToken').lean();
    expect(currentJob.status).toBe('active');
    expect(currentJob.lockedBy).toBe('worker-new');
    expect(currentJob.lockToken).toBe(newClaim.lockToken);
    expect(await JobEvent.countDocuments({ eventType: 'JOB_FAILED' })).toBe(0);
  });

  it('IT-WRK-09: ShutdownManager stops loop within grace period and disconnects cleanly', async () => {
    const user = await createSeedUser();
    await Job.create({
      createdBy: user._id,
      name: 'Graceful shutdown job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Graceful', durationMs: 80 },
    });

    const loop = createWorkerLoop({
      workerId: 'worker-grace',
      concurrency: 1,
      pollIntervalMs: 50,
      leaseMs: 15000,
      heartbeatMs: 5000,
      leaseRecoveryIntervalMs: 5000,
      leaseRecoveryBatchSize: 20,
      handlerTimeoutMs: 5000,
      maxPayloadBytes: 16384,
      shutdownGraceMs: 2000,
    });

    await loop.runTick();
    expect(loop.getActiveCount()).toBe(1);

    const disconnectMock = vi.fn().mockResolvedValue(undefined);
    const exitMock = vi.fn();

    const { shutdown, unregister } = registerShutdownHandlers({
      loop,
      disconnectDatabase: disconnectMock,
      workerId: 'worker-grace',
      exit: exitMock,
    });

    await shutdown('SIGTERM');
    unregister();

    expect(loop.getActiveCount()).toBe(0);
    expect(disconnectMock).toHaveBeenCalledTimes(1);
    expect(exitMock).toHaveBeenCalledWith(0);

    const finished = await Job.findOne({ name: 'Graceful shutdown job' }).lean();
    expect(finished.status).toBe('completed');
  });

  it('renews active lease via heartbeat so LeaseRecovery does not expire long-running job', async () => {
    const user = await createSeedUser();
    const job = await Job.create({
      createdBy: user._id,
      name: 'Heartbeat renewal job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Heartbeat', durationMs: 260 },
    });

    const claimed = await claimNextJob({
      workerId: 'worker-hb',
      leaseMs: 140,
    });
    const initialLockedUntil = claimed.lockedUntil.getTime();

    const processingPromise = processClaimedJob(claimed, {
      workerId: 'worker-hb',
      leaseMs: 140,
      heartbeatMs: 40,
      handlerTimeoutMs: 5000,
    });

    // Wait past initial leaseMs while heartbeat keeps renewing lockedUntil
    await new Promise((resolve) => setTimeout(resolve, 170));
    const midRecovery = await recoverExpiredLeases();
    expect(midRecovery.recovered).toBe(0);

    const midDoc = await Job.findById(job._id).lean();
    expect(midDoc.status).toBe('active');
    expect(midDoc.lockedUntil.getTime()).toBeGreaterThan(initialLockedUntil);

    const outcome = await processingPromise;
    expect(outcome.status).toBe('completed');
    expect(await JobEvent.countDocuments({ jobId: job._id, eventType: 'LEASE_EXPIRED' })).toBe(0);
  });
});
