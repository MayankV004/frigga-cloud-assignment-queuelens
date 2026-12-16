import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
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

describe('Jobs and Dashboard REST APIs', () => {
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

  it('IT-JOB-01: creates valid jobs across allowlisted types and records JOB_CREATED', async () => {
    const { cookie, user } = await registerAndGetCookie(
      app,
      'owner@example.test'
    );

    const res = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Welcome email',
        type: 'SEND_EMAIL',
        payload: {
          to: 'recipient@example.test',
          subject: 'Hello',
          bodyPreview: 'Welcome to QueueLens',
        },
        priority: 5,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.job.status).toBe('queued');
    expect(res.body.data.job.createdBy).toBe(user.id);
    expect(res.body.data.job.priority).toBe(5);

    const eventsRes = await request(app)
      .get(`/api/jobs/${res.body.data.job.id}/events`)
      .set('Cookie', [cookie]);

    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.data.events).toHaveLength(1);
    expect(eventsRes.body.data.events[0].eventType).toBe('JOB_CREATED');
  });

  it('IT-JOB-02 & IT-JOB-03: rejects unknown job type and invalid payload without creating docs', async () => {
    const { cookie } = await registerAndGetCookie(app, 'val@example.test');

    const badType = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Bad job type',
        type: 'EXEC_SHELL',
        payload: { cmd: 'whoami' },
      });
    expect(badType.status).toBe(400);
    expect(badType.body.error.code).toBe('VALIDATION_ERROR');

    const badPayload = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Bad email payload',
        type: 'SEND_EMAIL',
        payload: { to: 'bad', subject: '', bodyPreview: 'ok' },
      });
    expect(badPayload.status).toBe(400);
    expect(badPayload.body.error.code).toBe('VALIDATION_ERROR');
    expect(badPayload.body.error.details.length).toBeGreaterThan(0);

    expect(await Job.countDocuments()).toBe(0);
    expect(await JobEvent.countDocuments()).toBe(0);
  });

  it('IT-JOB-04: rejects payload over 16 KiB with 413 PAYLOAD_TOO_LARGE JSON envelope', async () => {
    const { cookie } = await registerAndGetCookie(app, 'big@example.test');

    const res = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Oversized job',
        type: 'GENERATE_REPORT',
        payload: {
          reportName: 'Big',
          extra: 'x'.repeat(17000),
        },
      });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(res.body.error.requestId).toBeTruthy();
    expect(await Job.countDocuments()).toBe(0);
  });

  it('IT-JOB-06: filters, paginates, sorts via 4-value allowlist, and rejects invalid sort', async () => {
    const { cookie } = await registerAndGetCookie(app, 'list@example.test');

    await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Low priority email',
        type: 'SEND_EMAIL',
        payload: { to: 'a@example.test', subject: 'S', bodyPreview: 'B' },
        priority: 1,
      });

    await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'High priority report',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R1' },
        priority: 5,
      });

    const filtered = await request(app)
      .get('/api/jobs?status=queued&type=GENERATE_REPORT&sort=priority_desc&page=1&limit=10')
      .set('Cookie', [cookie]);

    expect(filtered.status).toBe(200);
    expect(filtered.body.data.jobs).toHaveLength(1);
    expect(filtered.body.data.jobs[0].name).toBe('High priority report');
    expect(filtered.body.meta.total).toBe(1);

    const prioritySorted = await request(app)
      .get('/api/jobs?sort=priority_desc')
      .set('Cookie', [cookie]);
    expect(prioritySorted.status).toBe(200);
    expect(prioritySorted.body.data.jobs.map((j) => j.priority)).toEqual([5, 1]);

    const badSort = await request(app)
      .get('/api/jobs?sort=lockedBy_asc')
      .set('Cookie', [cookie]);
    expect(badSort.status).toBe(400);
    expect(badSort.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('IT-JOB-07, IT-JOB-08 & IT-AUTH-06: enforces INVALID_ID and cross-user 404 isolation', async () => {
    const userA = await registerAndGetCookie(app, 'usera@example.test');
    const userB = await registerAndGetCookie(app, 'userb@example.test');

    const created = await request(app)
      .post('/api/jobs')
      .set('Cookie', [userA.cookie])
      .send({
        name: 'Private job',
        type: 'RESIZE_IMAGE',
        payload: { fileName: 'pic.png', width: 100, height: 100 },
      });

    const jobId = created.body.data.job.id;

    const badId = await request(app)
      .get('/api/jobs/not-an-object-id')
      .set('Cookie', [userA.cookie]);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('INVALID_ID');

    const foreignJob = await request(app)
      .get(`/api/jobs/${jobId}`)
      .set('Cookie', [userB.cookie]);
    expect(foreignJob.status).toBe(404);
    expect(foreignJob.body.error.code).toBe('JOB_NOT_FOUND');

    const foreignEvents = await request(app)
      .get(`/api/jobs/${jobId}/events`)
      .set('Cookie', [userB.cookie]);
    expect(foreignEvents.status).toBe(404);
    expect(foreignEvents.body.error.code).toBe('JOB_NOT_FOUND');
  });

  it('IT-JOB-09: strips lockToken and requestFingerprint from list and detail responses', async () => {
    const { cookie, user } = await registerAndGetCookie(
      app,
      'dto@example.test'
    );

    const job = await Job.create({
      createdBy: user.id,
      name: 'Active locked job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Q1' },
      status: 'active',
      lockedBy: 'worker-1',
      lockToken: 'secret-lock-token-value',
      lockedUntil: new Date(Date.now() + 15000),
      requestFingerprint: 'secret-fingerprint-sha256',
    });

    const detailRes = await request(app)
      .get(`/api/jobs/${job._id}`)
      .set('Cookie', [cookie]);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.job.lockToken).toBeUndefined();
    expect(detailRes.body.data.job.requestFingerprint).toBeUndefined();

    const listRes = await request(app)
      .get('/api/jobs')
      .set('Cookie', [cookie]);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.jobs[0].lockToken).toBeUndefined();
    expect(listRes.body.data.jobs[0].requestFingerprint).toBeUndefined();
  });

  it('GET /api/dashboard/stats returns owner-scoped counts and null or 1-decimal successRate', async () => {
    const userA = await registerAndGetCookie(app, 'statsa@example.test');
    const userB = await registerAndGetCookie(app, 'statsb@example.test');

    const emptyStats = await request(app)
      .get('/api/dashboard/stats')
      .set('Cookie', [userA.cookie]);
    expect(emptyStats.status).toBe(200);
    expect(emptyStats.body.data).toEqual({
      totalJobs: 0,
      queued: 0,
      active: 0,
      completed: 0,
      dead: 0,
      successRate: null,
    });

    await Job.create([
      {
        createdBy: userA.user.id,
        name: 'Job 1',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R1' },
        status: 'completed',
        completedAt: new Date(),
      },
      {
        createdBy: userA.user.id,
        name: 'Job 2',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R2' },
        status: 'completed',
        completedAt: new Date(),
      },
      {
        createdBy: userA.user.id,
        name: 'Job 3',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R3' },
        status: 'dead',
      },
      {
        createdBy: userA.user.id,
        name: 'Job 4',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R4' },
        status: 'queued',
      },
      {
        createdBy: userB.user.id,
        name: 'Foreign dead job',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'R5' },
        status: 'dead',
      },
    ]);

    const stats = await request(app)
      .get('/api/dashboard/stats')
      .set('Cookie', [userA.cookie]);
    expect(stats.status).toBe(200);
    expect(stats.body.data).toEqual({
      totalJobs: 4,
      queued: 1,
      active: 0,
      completed: 2,
      dead: 1,
      successRate: 66.7,
    });
  });

  it('rejects MongoDB operator injection in query filters and job payloads with 400 VALIDATION_ERROR', async () => {
    const { cookie } = await registerAndGetCookie(app, 'inject@example.test');

    const badFilter = await request(app)
      .get('/api/jobs?status[$ne]=completed')
      .set('Cookie', [cookie]);
    expect(badFilter.status).toBe(400);
    expect(badFilter.body.error.code).toBe('VALIDATION_ERROR');

    const badPayload = await request(app)
      .post('/api/jobs')
      .set('Cookie', [cookie])
      .send({
        name: 'Operator probe',
        type: 'SEND_EMAIL',
        payload: {
          to: { $ne: '' },
          subject: 'Probe',
          bodyPreview: 'Body',
          $where: '1 == 1',
        },
      });
    expect(badPayload.status).toBe(400);
    expect(badPayload.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('verifies job list query uses owner-scoped compound index via explain("executionStats")', async () => {
    const { user } = await registerAndGetCookie(app, 'explainlist@example.test');

    const docs = Array.from({ length: 12 }, (_, idx) => ({
      createdBy: user.id,
      name: `List job ${idx}`,
      type: 'GENERATE_REPORT',
      payload: { reportName: `R${idx}` },
      status: idx % 2 === 0 ? 'queued' : 'completed',
      priority: (idx % 5) + 1,
    }));
    await Job.create(docs);

    const explain = await Job.find({
      createdBy: new mongoose.Types.ObjectId(user.id),
      status: 'queued',
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .explain('executionStats');

    const planText = JSON.stringify(explain.queryPlanner.winningPlan);
    expect(planText).toContain('IXSCAN');
    expect(planText).toContain('createdBy');
  });
});
