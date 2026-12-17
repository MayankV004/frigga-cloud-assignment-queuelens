import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
import { User } from '../../src/models/User.js';
import { claimNextJob } from '../../src/workers/claimNextJob.js';
import { processClaimedJob } from '../../src/workers/jobProcessor.js';
import {
  clearTestCollections,
  setupTestDatabase,
  teardownTestDatabase,
} from '../setup/database.js';

async function createSeedUser() {
  return User.create({
    name: 'Worker Test User',
    email: 'worker-test@example.test',
    passwordHash: '$2b$10$examplehashvalue',
  });
}

describe('Worker atomic claim and simulated handler execution', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('IT-WRK-01 & IT-WRK-06: claims due job, executes all 3 simulated handlers, clears lock/lastError, and records events', async () => {
    const user = await createSeedUser();

    const fixtures = [
      {
        name: 'Email job',
        type: 'SEND_EMAIL',
        payload: {
          to: 'dev@example.test',
          subject: 'Build passed',
          bodyPreview: 'All checks passed.',
          durationMs: 10,
        },
      },
      {
        name: 'Report job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Daily Ops', durationMs: 10 },
      },
      {
        name: 'Resize job',
        type: 'RESIZE_IMAGE',
        payload: { fileName: 'avatar.png', width: 256, height: 256, durationMs: 10 },
      },
    ];

    for (const fixture of fixtures) {
      const job = await Job.create({
        createdBy: user._id,
        name: fixture.name,
        type: fixture.type,
        payload: fixture.payload,
        lastError: 'Prior transient error',
      });

      const claimed = await claimNextJob({
        workerId: 'worker-1',
        leaseMs: 15000,
      });

      expect(claimed).toBeTruthy();
      expect(claimed._id.toString()).toBe(job._id.toString());
      expect(claimed.status).toBe('active');
      expect(claimed.attemptsMade).toBe(1);
      expect(claimed.lockToken).toBeTruthy();
      expect(claimed.startedAt).toBeInstanceOf(Date);

      const outcome = await processClaimedJob(claimed, {
        workerId: 'worker-1',
      });

      expect(outcome.status).toBe('completed');
      const reloaded = await Job.findById(job._id)
        .select('+lockToken')
        .lean();
      expect(reloaded.status).toBe('completed');
      expect(reloaded.result.simulated).toBe(true);
      expect(reloaded.completedAt).toBeInstanceOf(Date);
      expect(reloaded.lockedBy).toBeUndefined();
      expect(reloaded.lockToken).toBeUndefined();
      expect(reloaded.lockedUntil).toBeUndefined();
      expect(reloaded.lastError).toBeUndefined();

      const events = await JobEvent.find({ jobId: job._id })
        .sort({ createdAt: 1, _id: 1 })
        .lean();
      expect(events.map((e) => e.eventType)).toEqual([
        'JOB_CLAIMED',
        'JOB_COMPLETED',
      ]);
    }
  });

  it('IT-WRK-02: two concurrent claimers racing on one due job produce exactly one claim', async () => {
    const user = await createSeedUser();
    await Job.create({
      createdBy: user._id,
      name: 'Single contended job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Contended', durationMs: 10 },
    });

    const [claimA, claimB] = await Promise.all([
      claimNextJob({ workerId: 'worker-a', leaseMs: 15000 }),
      claimNextJob({ workerId: 'worker-b', leaseMs: 15000 }),
    ]);

    const wins = [claimA, claimB].filter(Boolean);
    expect(wins).toHaveLength(1);
    expect(await JobEvent.countDocuments({ eventType: 'JOB_CLAIMED' })).toBe(1);
  });

  it('IT-WRK-03: two concurrent claimers racing on multiple jobs assign each job uniquely', async () => {
    const user = await createSeedUser();
    await Job.create([
      {
        createdBy: user._id,
        name: 'Job 1',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R1', durationMs: 0 },
      },
      {
        createdBy: user._id,
        name: 'Job 2',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R2', durationMs: 0 },
      },
    ]);

    const firstRound = await Promise.all([
      claimNextJob({ workerId: 'worker-a', leaseMs: 15000 }),
      claimNextJob({ workerId: 'worker-b', leaseMs: 15000 }),
    ]);
    const secondRound = await Promise.all([
      claimNextJob({ workerId: 'worker-a', leaseMs: 15000 }),
      claimNextJob({ workerId: 'worker-b', leaseMs: 15000 }),
    ]);

    const claimedIds = [...firstRound, ...secondRound]
      .filter(Boolean)
      .map((doc) => doc._id.toString());

    expect(claimedIds).toHaveLength(2);
    expect(new Set(claimedIds).size).toBe(2);
  });

  it('IT-WRK-04 & IT-WRK-05: ignores future runAt jobs and selects higher priority first', async () => {
    const user = await createSeedUser();
    const now = new Date('2026-12-16T12:00:00.000Z');

    await Job.create({
      createdBy: user._id,
      name: 'Future job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Future' },
      priority: 5,
      runAt: new Date(now.getTime() + 60_000),
    });

    const low = await Job.create({
      createdBy: user._id,
      name: 'Due low priority',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Low' },
      priority: 1,
      runAt: new Date(now.getTime() - 1000),
    });

    const high = await Job.create({
      createdBy: user._id,
      name: 'Due high priority',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'High' },
      priority: 5,
      runAt: new Date(now.getTime() - 1000),
    });

    const first = await claimNextJob({
      workerId: 'worker-1',
      leaseMs: 15000,
      now,
    });
    expect(first._id.toString()).toBe(high._id.toString());

    const second = await claimNextJob({
      workerId: 'worker-1',
      leaseMs: 15000,
      now,
    });
    expect(second._id.toString()).toBe(low._id.toString());

    const third = await claimNextJob({
      workerId: 'worker-1',
      leaseMs: 15000,
      now,
    });
    expect(third).toBeNull();
  });

  it('IT-WRK-08: rejects stale lockToken completion without overwriting newer owner', async () => {
    const user = await createSeedUser();
    const job = await Job.create({
      createdBy: user._id,
      name: 'Stale lock test',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Stale', durationMs: 10 },
      status: 'active',
      attemptsMade: 1,
      lockedBy: 'worker-new',
      lockToken: 'new-valid-lock-token',
      lockedUntil: new Date(Date.now() + 15000),
    });

    const staleFakeJob = {
      _id: new mongoose.Types.ObjectId(job._id),
      createdBy: user._id,
      type: job.type,
      payload: job.payload,
      attemptsMade: 1,
      retryGeneration: 0,
      lockToken: 'old-expired-lock-token',
    };

    const outcome = await processClaimedJob(staleFakeJob, {
      workerId: 'worker-old',
    });

    expect(outcome.status).toBe('stale_lock');

    const persisted = await Job.findById(job._id).select('+lockToken').lean();
    expect(persisted.status).toBe('active');
    expect(persisted.lockedBy).toBe('worker-new');
    expect(persisted.lockToken).toBe('new-valid-lock-token');
    expect(await JobEvent.countDocuments({ eventType: 'JOB_COMPLETED' })).toBe(0);
  });

  it('preserves startedAt on subsequent retry claims', async () => {
    const user = await createSeedUser();
    const firstStarted = new Date('2026-12-16T10:00:00.000Z');
    const retryTime = new Date('2026-12-16T10:05:00.000Z');

    const job = await Job.create({
      createdBy: user._id,
      name: 'Retry startedAt test',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'StartedAt' },
      status: 'queued',
      attemptsMade: 1,
      startedAt: firstStarted,
      runAt: retryTime,
    });

    const claimed = await claimNextJob({
      workerId: 'worker-1',
      leaseMs: 15000,
      now: retryTime,
    });

    expect(claimed._id.toString()).toBe(job._id.toString());
    expect(claimed.attemptsMade).toBe(2);
    expect(claimed.startedAt.toISOString()).toBe(firstStarted.toISOString());
  });

  it('rejects stale lockToken on failure path without writing JOB_FAILED or overwriting new owner', async () => {
    const user = await createSeedUser();
    const job = await Job.create({
      createdBy: user._id,
      name: 'Stale lock failure test',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'StaleFail', durationMs: 0, failUntilAttempt: 1 },
      status: 'active',
      attemptsMade: 1,
      maxAttempts: 3,
      lockedBy: 'worker-new',
      lockToken: 'new-owner-token',
      lockedUntil: new Date(Date.now() + 15000),
    });

    const staleFakeJob = {
      _id: new mongoose.Types.ObjectId(job._id),
      createdBy: user._id,
      type: job.type,
      payload: job.payload,
      attemptsMade: 1,
      maxAttempts: 3,
      backoffMs: 2000,
      retryGeneration: 0,
      lockToken: 'stale-owner-token',
    };

    const outcome = await processClaimedJob(staleFakeJob, {
      workerId: 'worker-old',
    });

    expect(outcome.status).toBe('stale_lock');

    const persisted = await Job.findById(job._id).select('+lockToken').lean();
    expect(persisted.status).toBe('active');
    expect(persisted.lockedBy).toBe('worker-new');
    expect(persisted.lockToken).toBe('new-owner-token');
    expect(await JobEvent.countDocuments({ jobId: job._id })).toBe(0);
  });
});
