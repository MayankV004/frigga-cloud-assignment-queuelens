import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
import { claimNextJob } from '../../src/workers/claimNextJob.js';
import { processClaimedJob } from '../../src/workers/jobProcessor.js';
import {
  clearTestCollections,
  createTestEnv,
  setupTestDatabase,
  teardownTestDatabase,
} from '../setup/database.js';
import { buildUserInput } from '../setup/fixtures.js';

async function registerAndGetCookie(app, email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send(buildUserInput({ email }));
  return {
    cookie: res.headers['set-cookie'][0].split(';')[0],
    user: res.body.data.user,
  };
}

describe('Retry, DLQ, idempotency, timeout, and manual retry integration', () => {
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

  it('IT-REL-01: fails first attempt with exponential backoff, then completes and clears lastError', async () => {
    const { cookie } = await registerAndGetCookie(app, 'retry1@example.test');
    const t0 = new Date('2026-12-16T00:00:00.000Z');

    const createdRes = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Transient failure job',
        type: 'GENERATE_REPORT',
        payload: {
          reportName: 'Transient',
          durationMs: 0,
          failUntilAttempt: 1,
        },
        maxAttempts: 3,
        backoffMs: 2000,
        runAt: t0.toISOString(),
      });

    expect(createdRes.status).toBe(201);
    const jobId = createdRes.body.data.job.id;

    // Attempt 1 fails
    const claim1 = await claimNextJob({
      workerId: 'worker-1',
      leaseMs: 15000,
      now: t0,
    });
    expect(claim1.attemptsMade).toBe(1);

    const failTime = new Date(t0.getTime() + 100);
    const outcome1 = await processClaimedJob(claim1, {
      workerId: 'worker-1',
      nowFn: () => failTime,
    });
    expect(outcome1.status).toBe('retry_scheduled');
    expect(outcome1.job.status).toBe('queued');
    expect(outcome1.job.runAt.toISOString()).toBe(
      new Date(failTime.getTime() + 2000).toISOString()
    );
    expect(outcome1.job.lastError).toContain('Simulated failure on attempt 1');

    // Early poll before runAt must not claim
    const earlyClaim = await claimNextJob({
      workerId: 'worker-1',
      leaseMs: 15000,
      now: new Date(failTime.getTime() + 1000),
    });
    expect(earlyClaim).toBeNull();

    // Attempt 2 succeeds after backoff
    const dueTime = new Date(failTime.getTime() + 2000);
    const claim2 = await claimNextJob({
      workerId: 'worker-1',
      leaseMs: 15000,
      now: dueTime,
    });
    expect(claim2.attemptsMade).toBe(2);

    const outcome2 = await processClaimedJob(claim2, {
      workerId: 'worker-1',
      nowFn: () => new Date(dueTime.getTime() + 50),
    });
    expect(outcome2.status).toBe('completed');
    expect(outcome2.job.lastError).toBeUndefined();

    const eventsRes = await request(app)
      .get(`/api/jobs/${jobId}/events`)
      .set('Cookie', [cookie]);
    expect(eventsRes.body.data.events.map((e) => e.eventType)).toEqual([
      'JOB_CREATED',
      'JOB_CLAIMED',
      'JOB_FAILED',
      'RETRY_SCHEDULED',
      'JOB_CLAIMED',
      'JOB_COMPLETED',
    ]);
  });

  it('IT-REL-02 & IT-REL-03: moves exhausted job to DLQ, then manual retry resets failUntilAttempt and succeeds', async () => {
    const { cookie } = await registerAndGetCookie(app, 'dlq@example.test');
    let clock = new Date('2026-12-16T01:00:00.000Z');

    const createdRes = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Always failing report',
        type: 'GENERATE_REPORT',
        payload: {
          reportName: 'DLQ Report',
          durationMs: 0,
          failUntilAttempt: 5,
        },
        maxAttempts: 2,
        backoffMs: 1000,
        runAt: clock.toISOString(),
        idempotencyKey: 'dlq-idem-key',
      });

    const jobId = createdRes.body.data.job.id;

    // Claim 1 -> fails -> queued
    const c1 = await claimNextJob({ workerId: 'w1', leaseMs: 15000, now: clock });
    await processClaimedJob(c1, { workerId: 'w1', nowFn: () => clock });

    // Claim 2 -> fails -> dead
    clock = new Date(clock.getTime() + 2000);
    const c2 = await claimNextJob({ workerId: 'w1', leaseMs: 15000, now: clock });
    const o2 = await processClaimedJob(c2, { workerId: 'w1', nowFn: () => clock });
    expect(o2.status).toBe('dead');

    // Visible in DLQ query
    const dlqRes = await request(app)
      .get('/api/jobs?status=dead')
      .set('Cookie', [cookie]);
    expect(dlqRes.body.data.jobs).toHaveLength(1);
    expect(dlqRes.body.data.jobs[0].id).toBe(jobId);

    // Manual retry (empty body)
    const retryRes = await request(app)
      .post(`/api/jobs/${jobId}/retry`)
      .set('Cookie', [cookie]);

    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.job.status).toBe('queued');
    expect(retryRes.body.data.job.retryGeneration).toBe(1);
    expect(retryRes.body.data.job.attemptsMade).toBe(0);
    expect(retryRes.body.data.job.payload.failUntilAttempt).toBe(0);
    expect(retryRes.body.data.job.lastError).toBeNull();
    expect(retryRes.body.data.job.startedAt).toBeNull();
    expect(retryRes.body.data.job.result).toBeNull();

    // Idempotency replay with original failUntilAttempt=5 still matches immutable requestFingerprint
    const replayAfterRetry = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Always failing report',
        type: 'GENERATE_REPORT',
        payload: {
          reportName: 'DLQ Report',
          durationMs: 0,
          failUntilAttempt: 5,
        },
        maxAttempts: 2,
        backoffMs: 1000,
        runAt: '2026-12-16T01:00:00.000Z',
        idempotencyKey: 'dlq-idem-key',
      });
    expect(replayAfterRetry.status).toBe(200);
    expect(replayAfterRetry.body.data.job.id).toBe(jobId);

    // Next worker claim succeeds in generation 1
    const c3 = await claimNextJob({
      workerId: 'w1',
      leaseMs: 15000,
      now: new Date(),
    });
    expect(c3.retryGeneration).toBe(1);
    expect(c3.attemptsMade).toBe(1);

    const o3 = await processClaimedJob(c3, { workerId: 'w1' });
    expect(o3.status).toBe('completed');

    const events = await JobEvent.find({ jobId })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    expect(events.map((e) => e.eventType)).toEqual([
      'JOB_CREATED',
      'JOB_CLAIMED',
      'JOB_FAILED',
      'RETRY_SCHEDULED',
      'JOB_CLAIMED',
      'JOB_FAILED',
      'JOB_MOVED_TO_DLQ',
      'MANUAL_RETRY',
      'JOB_CLAIMED',
      'JOB_COMPLETED',
    ]);
  });

  it('IT-REL-04 & IT-AUTH-07: rejects manual retry on non-dead jobs (409) and foreign dead jobs (404)', async () => {
    const userA = await registerAndGetCookie(app, 'ownerA@example.test');
    const userB = await registerAndGetCookie(app, 'ownerB@example.test');

    const queuedRes = await request(app)
      .post('/api/jobs')
      .set('Cookie', [userA.cookie])
      .send({
        name: 'Queued job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Q' },
      });

    const nonDeadRetry = await request(app)
      .post(`/api/jobs/${queuedRes.body.data.job.id}/retry`)
      .set('Cookie', [userA.cookie]);
    expect(nonDeadRetry.status).toBe(409);
    expect(nonDeadRetry.body.error.code).toBe('JOB_NOT_RETRYABLE');

    const deadJob = await Job.create({
      createdBy: userA.user.id,
      name: 'Dead job A',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Dead' },
      status: 'dead',
      attemptsMade: 3,
    });

    const foreignRetry = await request(app)
      .post(`/api/jobs/${deadJob._id}/retry`)
      .set('Cookie', [userB.cookie]);
    expect(foreignRetry.status).toBe(404);
    expect(foreignRetry.body.error.code).toBe('JOB_NOT_FOUND');
  });

  it('IT-JOB-05 & IT-REL-08: enforces per-user idempotency 200 replay, 409 conflict, and cross-user isolation', async () => {
    const userA = await registerAndGetCookie(app, 'idemA@example.test');
    const userB = await registerAndGetCookie(app, 'idemB@example.test');

    const basePayload = {
      name: 'Idempotent email',
      type: 'SEND_EMAIL',
      payload: {
        to: 'dest@example.test',
        subject: 'Hello',
        bodyPreview: 'Preview',
      },
      idempotencyKey: 'shared-key-123',
    };

    const first = await request(app)
      .post('/api/jobs')
      .set('Cookie', [userA.cookie])
      .send(basePayload);
    expect(first.status).toBe(201);

    // Same user, same key, omitted runAt -> 200 replay
    const replay = await request(app)
      .post('/api/jobs')
      .set('Cookie', [userA.cookie])
      .send(basePayload);
    expect(replay.status).toBe(200);
    expect(replay.body.data.job.id).toBe(first.body.data.job.id);

    // Same user, same key, differing parameter -> 409 IDEMPOTENCY_CONFLICT
    const conflict = await request(app)
      .post('/api/jobs')
      .set('Cookie', [userA.cookie])
      .send({
        ...basePayload,
        priority: 5,
      });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('IDEMPOTENCY_CONFLICT');

    // Different user, same key -> 201 creates separate job
    const userBCreate = await request(app)
      .post('/api/jobs')
      .set('Cookie', [userB.cookie])
      .send(basePayload);
    expect(userBCreate.status).toBe(201);
    expect(userBCreate.body.data.job.id).not.toBe(first.body.data.job.id);
    expect(await Job.countDocuments()).toBe(2);
  });

  it('IT-REL-09: aborts handler exceeding JOB_HANDLER_TIMEOUT_MS and transitions via CAS', async () => {
    const { cookie } = await registerAndGetCookie(app, 'timeout@example.test');

    await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Slow handler timeout job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Slow', durationMs: 2000 },
        maxAttempts: 1,
      });

    const claimed = await claimNextJob({
      workerId: 'w-timeout',
      leaseMs: 15000,
    });

    const outcome = await processClaimedJob(claimed, {
      workerId: 'w-timeout',
      leaseMs: 15000,
      heartbeatMs: 5000,
      handlerTimeoutMs: 40,
    });

    expect(outcome.status).toBe('dead');
    expect(outcome.job.lastError).toContain('timed out');

    const events = await JobEvent.find({ jobId: claimed._id })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    expect(events.map((e) => e.eventType)).toEqual([
      'JOB_CREATED',
      'JOB_CLAIMED',
      'JOB_FAILED',
      'JOB_MOVED_TO_DLQ',
    ]);
  });

  it('P3-T05 explain(): verifies claim query uses the queue index with future-scheduled fixtures', async () => {
    const { user } = await registerAndGetCookie(app, 'explain@example.test');
    const now = new Date('2026-12-16T05:00:00.000Z');

    await Job.create([
      {
        createdBy: user.id,
        name: 'Future high',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'F1' },
        priority: 5,
        runAt: new Date(now.getTime() + 60_000),
      },
      {
        createdBy: user.id,
        name: 'Due normal',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'D1' },
        priority: 3,
        runAt: new Date(now.getTime() - 1000),
      },
    ]);

    const explanation = await Job.collection
      .find({ status: 'queued', runAt: { $lte: now } })
      .sort({ priority: -1, createdAt: 1 })
      .limit(1)
      .explain('executionStats');

    const winningPlan = JSON.stringify(explanation.queryPlanner.winningPlan);
    expect(winningPlan).toContain('IXSCAN');
    expect(winningPlan).toContain('status_1_priority_-1_createdAt_1_runAt_1');
  });

  it('handles concurrent idempotency requests atomically (201+200 replay and 201+409 conflict)', async () => {
    const { cookie } = await registerAndGetCookie(app, 'concurrent-idem@example.test');

    const matchingBody = {
      name: 'Concurrent identical job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Concurrent' },
      priority: 3,
      idempotencyKey: 'concurrent-idem-same',
    };

    const [resA, resB] = await Promise.all([
      request(app).post('/api/jobs').set('Cookie', [cookie]).send(matchingBody),
      request(app).post('/api/jobs').set('Cookie', [cookie]).send(matchingBody),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 201]);
    expect(resA.body.data.job.id).toBe(resB.body.data.job.id);
    expect(
      await Job.countDocuments({ idempotencyKey: 'concurrent-idem-same' })
    ).toBe(1);
    expect(
      await JobEvent.countDocuments({
        jobId: resA.body.data.job.id,
        eventType: 'JOB_CREATED',
      })
    ).toBe(1);

    const conflictKey = 'concurrent-idem-conflict';
    const [resC1, resC2] = await Promise.all([
      request(app)
        .post('/api/jobs')
        .set('Cookie', [cookie])
        .send({
          name: 'Concurrent conflict job',
          type: 'GENERATE_REPORT',
          payload: { reportName: 'C1' },
          priority: 2,
          idempotencyKey: conflictKey,
        }),
      request(app)
        .post('/api/jobs')
        .set('Cookie', [cookie])
        .send({
          name: 'Concurrent conflict job',
          type: 'GENERATE_REPORT',
          payload: { reportName: 'C1' },
          priority: 5,
          idempotencyKey: conflictKey,
        }),
    ]);

    const conflictStatuses = [resC1.status, resC2.status].sort((a, b) => a - b);
    expect(conflictStatuses).toEqual([201, 409]);
    const conflictRes = resC1.status === 409 ? resC1 : resC2;
    expect(conflictRes.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(await Job.countDocuments({ idempotencyKey: conflictKey })).toBe(1);
  });

  it('allows only one concurrent manual retry on a dead job (200 + 409)', async () => {
    const { cookie, user } = await registerAndGetCookie(
      app,
      'concurrent-retry@example.test'
    );

    const deadJob = await Job.create({
      createdBy: user.id,
      name: 'Dead concurrent retry',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'ConcurrentRetry', failUntilAttempt: 3 },
      status: 'dead',
      attemptsMade: 3,
      maxAttempts: 3,
      deadAt: new Date(),
    });

    const [r1, r2] = await Promise.all([
      request(app).post(`/api/jobs/${deadJob._id}/retry`).set('Cookie', [cookie]),
      request(app).post(`/api/jobs/${deadJob._id}/retry`).set('Cookie', [cookie]),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const okRes = r1.status === 200 ? r1 : r2;
    const errRes = r1.status === 409 ? r1 : r2;
    expect(okRes.body.data.job.status).toBe('queued');
    expect(okRes.body.data.job.retryGeneration).toBe(1);
    expect(okRes.body.data.job.payload.failUntilAttempt).toBe(0);
    expect(errRes.body.error.code).toBe('JOB_NOT_RETRYABLE');
    expect(
      await JobEvent.countDocuments({
        jobId: deadJob._id,
        eventType: 'MANUAL_RETRY',
      })
    ).toBe(1);
  });

  it('applies capped multi-attempt exponential backoff across consecutive retries', async () => {
    const { cookie } = await registerAndGetCookie(app, 'backoff-multi@example.test');
    const t0 = new Date('2026-12-16T06:00:00.000Z');

    await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Multi-attempt capped backoff',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Backoff', durationMs: 0, failUntilAttempt: 2 },
        maxAttempts: 3,
        backoffMs: 1000,
        runAt: t0.toISOString(),
      });

    // Attempt 1 fails -> delay = min(1000 * 2^0, 1500) = 1000ms
    const c1 = await claimNextJob({ workerId: 'w-bo', leaseMs: 15000, now: t0 });
    const o1 = await processClaimedJob(c1, {
      workerId: 'w-bo',
      maxBackoffMs: 1500,
      nowFn: () => t0,
    });
    expect(o1.status).toBe('retry_scheduled');
    expect(o1.job.runAt.toISOString()).toBe(
      new Date(t0.getTime() + 1000).toISOString()
    );

    // Attempt 2 fails -> raw 1000 * 2^1 = 2000ms, capped at 1500ms
    const t1 = new Date(t0.getTime() + 1000);
    const c2 = await claimNextJob({ workerId: 'w-bo', leaseMs: 15000, now: t1 });
    const o2 = await processClaimedJob(c2, {
      workerId: 'w-bo',
      maxBackoffMs: 1500,
      nowFn: () => t1,
    });
    expect(o2.status).toBe('retry_scheduled');
    expect(o2.job.runAt.toISOString()).toBe(
      new Date(t1.getTime() + 1500).toISOString()
    );

    // Attempt 3 succeeds
    const t2 = new Date(t1.getTime() + 1500);
    const c3 = await claimNextJob({ workerId: 'w-bo', leaseMs: 15000, now: t2 });
    const o3 = await processClaimedJob(c3, {
      workerId: 'w-bo',
      maxBackoffMs: 1500,
      nowFn: () => t2,
    });
    expect(o3.status).toBe('completed');
    expect(o3.job.attemptsMade).toBe(3);
  });
});
