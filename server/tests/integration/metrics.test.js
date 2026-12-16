import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createMetricsServer } from '../../src/metrics/metricsServer.js';
import {
  assertMetricLabelCompliance,
  createWorkerMetrics,
} from '../../src/metrics/workerMetrics.js';
import { Job, JOB_STATUSES } from '../../src/models/Job.js';
import { User } from '../../src/models/User.js';
import { createWorkerLoop } from '../../src/workers/workerLoop.js';
import {
  clearTestCollections,
  createTestEnv,
  setupTestDatabase,
  teardownTestDatabase,
} from '../setup/database.js';

describe('Prometheus metrics endpoint and worker instrumentation integration', () => {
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

  it('does not expose /metrics on the public Express API and rejects unauthenticated scrapes on internal port', async () => {
    const publicMetrics = await request(app).get('/api/metrics');
    expect(publicMetrics.status).toBe(404);

    const metrics = createWorkerMetrics({ workerId: 'test-worker-1' });
    const metricsServer = createMetricsServer({
      registry: metrics.registry,
      authToken: 'super-secret-metrics-token-1234',
      host: '127.0.0.1',
      port: 0,
    });

    const bound = await metricsServer.start();
    try {
      const noAuth = await fetch(`http://${bound.host}:${bound.port}/metrics`);
      expect(noAuth.status).toBe(401);

      const wrongAuth = await fetch(
        `http://${bound.host}:${bound.port}/metrics`,
        {
          headers: { Authorization: 'Bearer wrong-token' },
        }
      );
      expect(wrongAuth.status).toBe(401);

      const wrongPath = await fetch(
        `http://${bound.host}:${bound.port}/health`,
        {
          headers: { Authorization: 'Bearer super-secret-metrics-token-1234' },
        }
      );
      expect(wrongPath.status).toBe(404);

      const okRes = await fetch(`http://${bound.host}:${bound.port}/metrics`, {
        headers: { Authorization: 'Bearer super-secret-metrics-token-1234' },
      });
      expect(okRes.status).toBe(200);
      const body = await okRes.text();
      expect(body).toContain('queuelens_queue_depth');
    } finally {
      await metricsServer.stop();
    }
  });

  it('tracks claim, handler, retry, DLQ, lease-recovery counters and index-backed queue depth on live scrapes', async () => {
    const user = await User.create({
      name: 'Metrics User',
      email: 'metrics@example.test',
      passwordHash: '$2b$10$examplehashvalue',
    });

    const now = new Date('2026-12-16T12:00:00.000Z');
    await Job.create([
      {
        createdBy: user._id,
        name: 'Retry then complete',
        type: 'GENERATE_REPORT',
        payload: { reportName: 'Q4', durationMs: 1, failUntilAttempt: 1 },
        status: 'queued',
        maxAttempts: 2,
        backoffMs: 100,
        runAt: new Date(now.getTime() - 5000),
      },
      {
        createdBy: user._id,
        name: 'Exhaust to DLQ',
        type: 'SEND_EMAIL',
        payload: {
          to: 'dlq@example.test',
          subject: 'Fail',
          bodyPreview: 'Body',
          durationMs: 1,
          failUntilAttempt: 5,
        },
        status: 'queued',
        maxAttempts: 1,
        backoffMs: 100,
        runAt: new Date(now.getTime() - 4000),
      },
      {
        createdBy: user._id,
        name: 'Expired lease requeued',
        type: 'RESIZE_IMAGE',
        payload: { fileName: 'a.png', width: 100, height: 100, durationMs: 1 },
        status: 'active',
        attemptsMade: 1,
        maxAttempts: 3,
        backoffMs: 100,
        lockedBy: 'dead-worker',
        lockToken: 'tok-expired-1',
        lockedUntil: new Date(now.getTime() - 1000),
      },
      {
        createdBy: user._id,
        name: 'Expired lease DLQ',
        type: 'RESIZE_IMAGE',
        payload: { fileName: 'b.png', width: 100, height: 100, durationMs: 1 },
        status: 'active',
        attemptsMade: 2,
        maxAttempts: 2,
        backoffMs: 100,
        lockedBy: 'dead-worker',
        lockToken: 'tok-expired-2',
        lockedUntil: new Date(now.getTime() - 1000),
      },
    ]);

    const metrics = createWorkerMetrics({ workerId: 'metrics-worker-99' });
    const metricsServer = createMetricsServer({
      registry: metrics.registry,
      authToken: 'integration-metrics-token-1234',
      host: '127.0.0.1',
      port: 0,
    });
    const bound = await metricsServer.start();

    let clock = now.getTime();
    const loop = createWorkerLoop({
      workerId: 'metrics-worker-99',
      concurrency: 2,
      pollIntervalMs: 5000,
      leaseMs: 15000,
      heartbeatMs: 5000,
      leaseRecoveryIntervalMs: 5000,
      handlerTimeoutMs: 5000,
      maxPayloadBytes: 16384,
      retentionEnabled: false,
      nowFn: () => new Date(clock),
      metrics,
    });

    try {
      // Recover both expired leases (1 requeued, 1 dead)
      const recovery = await loop.runRecoveryPass();
      expect(recovery).toEqual({
        scanned: 2,
        recovered: 2,
        requeued: 1,
        deadLettered: 1,
      });

      // Run worker tick to process queued jobs (exhausts DLQ job + fails first attempt of retry job)
      await loop.runTick();
      await new Promise((r) => setTimeout(r, 80));

      // Advance clock past backoffMs (100ms) and process remaining retries to completion
      clock += 5000;
      await loop.runTick();
      await new Promise((r) => setTimeout(r, 80));

      await assertMetricLabelCompliance(metrics.registry);

      const scrapeRes = await fetch(
        `http://${bound.host}:${bound.port}/metrics`,
        {
          headers: { Authorization: 'Bearer integration-metrics-token-1234' },
        }
      );
      expect(scrapeRes.status).toBe(200);
      const text = await scrapeRes.text();

      expect(text).toContain('queuelens_job_claim_duration_seconds_count');
      expect(text).toContain('queuelens_job_handler_duration_seconds_count');
      expect(text).toContain(
        `queuelens_job_retries_total{type="GENERATE_REPORT",worker_id="${metrics.workerBucket}"} 1`
      );
      expect(text).toContain(
        `queuelens_job_retries_total{type="RESIZE_IMAGE",worker_id="${metrics.workerBucket}"} 1`
      );
      expect(text).toContain(
        `queuelens_job_dlq_total{type="SEND_EMAIL",outcome="exhausted",worker_id="${metrics.workerBucket}"} 1`
      );
      expect(text).toContain(
        `queuelens_job_dlq_total{type="RESIZE_IMAGE",outcome="lease_expired",worker_id="${metrics.workerBucket}"} 1`
      );
      expect(text).toContain(
        `queuelens_lease_recoveries_total{outcome="requeued",worker_id="${metrics.workerBucket}"} 1`
      );
      expect(text).toContain(
        `queuelens_lease_recoveries_total{outcome="dead",worker_id="${metrics.workerBucket}"} 1`
      );
      expect(text).toContain('queuelens_queue_depth{status="completed"} 2');
      expect(text).toContain('queuelens_queue_depth{status="dead"} 2');

      expect(text).not.toMatch(/jobId|userId|lockToken/);

      // Verify queue-depth count command uses COUNT_SCAN with 0 docs examined
      for (const status of JOB_STATUSES) {
        const exp = await mongoose.connection.db.command({
          explain: { count: 'jobs', query: { status } },
          verbosity: 'executionStats',
        });
        expect(JSON.stringify(exp.queryPlanner.winningPlan)).toContain(
          'COUNT_SCAN'
        );
        expect(exp.executionStats.totalDocsExamined).toBe(0);
      }
    } finally {
      await loop.stop();
      await metricsServer.stop();
    }
  });
});
