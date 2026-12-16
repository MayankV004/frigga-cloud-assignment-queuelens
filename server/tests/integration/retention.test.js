import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
import { User } from '../../src/models/User.js';
import { createJob, manualRetryJob } from '../../src/services/jobService.js';
import { runRetentionCleanup } from '../../src/services/retentionService.js';
import {
  clearTestCollections,
  createTestEnv,
  setupTestDatabase,
  teardownTestDatabase,
} from '../setup/database.js';
import { buildUserInput } from '../setup/fixtures.js';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

describe('Retention and archiving integration', () => {
  const env = createTestEnv();
  const app = createApp({ env });

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('removes expired terminal jobs and their JobEvents across bounded batches while keeping queued, active, and recent jobs', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send(buildUserInput({ email: 'retention@example.test' }));
    const userId = new mongoose.Types.ObjectId(reg.body.data.user.id);
    const now = new Date('2026-12-16T12:00:00.000Z');

    const [
      oldCompleted1,
      oldCompleted2,
      oldCompleted3,
      recentCompleted,
      oldDeadWithDeadAt,
      oldDeadLegacyUpdatedAt,
      recentDead,
      oldQueued,
      oldActive,
    ] = await Job.create([
      {
        createdBy: userId,
        name: 'Old completed 1',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'C1' },
        status: 'completed',
        completedAt: new Date(now.getTime() - 31 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Old completed 2',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'C2' },
        status: 'completed',
        completedAt: new Date(now.getTime() - 40 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Old completed 3',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'C3' },
        status: 'completed',
        completedAt: new Date(now.getTime() - 60 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Recent completed',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'CR' },
        status: 'completed',
        completedAt: new Date(now.getTime() - 10 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Old dead with deadAt',
        type: 'SEND_EMAIL',
        payload: { to: 'a@example.test', subject: 's', bodyPreview: 'b' },
        status: 'dead',
        deadAt: new Date(now.getTime() - 95 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Old dead legacy without deadAt',
        type: 'SEND_EMAIL',
        payload: { to: 'b@example.test', subject: 's', bodyPreview: 'b' },
        status: 'dead',
        createdAt: new Date(now.getTime() - 100 * DAY_MS),
        updatedAt: new Date(now.getTime() - 91 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Recent dead',
        type: 'SEND_EMAIL',
        payload: { to: 'c@example.test', subject: 's', bodyPreview: 'b' },
        status: 'dead',
        deadAt: new Date(now.getTime() - 30 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Aged queued job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Still queued' },
        status: 'queued',
        completedAt: new Date(now.getTime() - 120 * DAY_MS),
        createdAt: new Date(now.getTime() - 120 * DAY_MS),
      },
      {
        createdBy: userId,
        name: 'Aged active job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Still active' },
        status: 'active',
        lockedBy: 'worker-1',
        lockToken: 'tok-1',
        lockedUntil: new Date(now.getTime() + 60_000),
        createdAt: new Date(now.getTime() - 120 * DAY_MS),
      },
    ]);

    const allJobs = [
      oldCompleted1,
      oldCompleted2,
      oldCompleted3,
      recentCompleted,
      oldDeadWithDeadAt,
      oldDeadLegacyUpdatedAt,
      recentDead,
      oldQueued,
      oldActive,
    ];

    await JobEvent.insertMany(
      allJobs.flatMap((job) => [
        {
          jobId: job._id,
          userId,
          eventType: 'JOB_CREATED',
          message: `Created ${job.name}`,
        },
        {
          jobId: job._id,
          userId,
          eventType: 'JOB_CLAIMED',
          message: `Claimed ${job.name}`,
        },
      ])
    );

    // Force legacy updatedAt timestamp back on oldDeadLegacyUpdatedAt without Mongoose overwriting it
    await Job.collection.updateOne(
      { _id: oldDeadLegacyUpdatedAt._id },
      { $set: { updatedAt: new Date(now.getTime() - 91 * DAY_MS) } }
    );

    const firstRun = await runRetentionCleanup({
      now,
      completedDays: 30,
      deadDays: 90,
      idempotencyHours: 24,
      batchSize: 2,
      batchPauseMs: 1,
    });

    expect(firstRun).toEqual({
      deletedCompletedJobs: 3,
      deletedDeadJobs: 2,
      deletedEvents: 10,
      expiredIdempotencyKeys: 0,
    });

    const remainingIds = (await Job.find({}).select('_id').lean()).map((d) =>
      d._id.toString()
    );
    expect(remainingIds.sort()).toEqual(
      [recentCompleted, recentDead, oldQueued, oldActive]
        .map((j) => j._id.toString())
        .sort()
    );

    // Verify zero orphaned JobEvents exist for deleted jobs
    const deletedIds = [
      oldCompleted1,
      oldCompleted2,
      oldCompleted3,
      oldDeadWithDeadAt,
      oldDeadLegacyUpdatedAt,
    ].map((j) => j._id);
    expect(
      await JobEvent.countDocuments({ jobId: { $in: deletedIds } })
    ).toBe(0);
    expect(await JobEvent.countDocuments()).toBe(8);

    // Re-running cleanup immediately is idempotent
    const secondRun = await runRetentionCleanup({
      now,
      completedDays: 30,
      deadDays: 90,
      idempotencyHours: 24,
      batchSize: 2,
      batchPauseMs: 0,
    });
    expect(secondRun).toEqual({
      deletedCompletedJobs: 0,
      deletedDeadJobs: 0,
      deletedEvents: 0,
      expiredIdempotencyKeys: 0,
    });
  });

  it('expires idempotencyKey after 24 hours without deleting queued or recent jobs and allows key reuse', async () => {
    const user = await User.create({
      name: 'Idem Retention',
      email: 'idem-ret@example.test',
      passwordHash: '$2b$10$examplehashvalue',
    });

    const created = await createJob({
      userId: user._id,
      maxPayloadBytes: 16384,
      input: {
        name: 'First keyed job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Daily' },
        priority: 3,
        maxAttempts: 3,
        backoffMs: 2000,
        idempotencyKey: 'daily-key-1',
      },
    });
    expect(created.replayed).toBe(false);

    const now = new Date();
    const within24h = new Date(now.getTime() + 12 * HOUR_MS);
    const beforeExpiry = await runRetentionCleanup({
      now: within24h,
      idempotencyHours: 24,
    });
    expect(beforeExpiry.expiredIdempotencyKeys).toBe(0);

    const after24h = new Date(now.getTime() + 25 * HOUR_MS);
    const expiredRun = await runRetentionCleanup({
      now: after24h,
      completedDays: 30,
      deadDays: 90,
      idempotencyHours: 24,
    });
    expect(expiredRun).toEqual({
      deletedCompletedJobs: 0,
      deletedDeadJobs: 0,
      deletedEvents: 0,
      expiredIdempotencyKeys: 1,
    });

    // Queued job itself was NOT deleted, only its idempotencyKey/requestFingerprint
    const preserved = await Job.findById(created.job.id)
      .select('+requestFingerprint')
      .lean();
    expect(preserved).toBeTruthy();
    expect(preserved.status).toBe('queued');
    expect(preserved.idempotencyKey).toBeUndefined();
    expect(preserved.requestFingerprint).toBeUndefined();

    // Key can now be reused cleanly for a brand-new job
    const reused = await createJob({
      userId: user._id,
      maxPayloadBytes: 16384,
      input: {
        name: 'Reused key job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Daily Next Day' },
        priority: 3,
        maxAttempts: 3,
        backoffMs: 2000,
        idempotencyKey: 'daily-key-1',
      },
    });
    expect(reused.replayed).toBe(false);
    expect(reused.job.id).not.toBe(created.job.id);
  });

  it('clears deadAt when manually retrying a dead job and preserves claim IXSCAN index plan', async () => {
    const user = await User.create({
      name: 'Retry DeadAt',
      email: 'deadat@example.test',
      passwordHash: '$2b$10$examplehashvalue',
    });

    const [deadJob] = await Job.create([
      {
        createdBy: user._id,
        name: 'Dead job with deadAt',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Audit', failUntilAttempt: 3 },
        status: 'dead',
        deadAt: new Date(Date.now() - 10_000),
      },
      {
        createdBy: user._id,
        name: 'Due queued job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Due' },
        status: 'queued',
        runAt: new Date(Date.now() - 1000),
      },
    ]);

    const retried = await manualRetryJob({
      userId: user._id,
      jobId: deadJob._id,
    });
    expect(retried.status).toBe('queued');
    expect(retried.deadAt).toBeNull();

    const explain = await Job.find({
      status: 'queued',
      runAt: { $lte: new Date() },
    })
      .sort({ priority: -1, createdAt: 1 })
      .limit(1)
      .explain('executionStats');
    const planText = JSON.stringify(explain.queryPlanner.winningPlan);
    expect(planText).toContain('IXSCAN');
    expect(planText).toContain('status_1_priority_-1_createdAt_1_runAt_1');
    expect(planText).not.toContain('"stage":"SORT"');
  });
});
