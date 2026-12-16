import mongoose from 'mongoose';
import { Counter, Gauge, Histogram, Registry } from 'prom-client';
import { JOB_STATUSES } from '../models/Job.js';

export const ALLOWED_METRIC_LABELS = Object.freeze([
  'type',
  'status',
  'outcome',
  'worker_id',
]);

export const FORBIDDEN_METRIC_LABELS = Object.freeze([
  'jobId',
  'job_id',
  'userId',
  'user_id',
  'lockToken',
  'lock_token',
]);

const WORKER_BUCKET_COUNT = 8;

/**
 * Map a high-cardinality workerId (hostname-pid) into a bounded bucket label.
 * @param {string} workerId
 */
export function bucketWorkerId(workerId = 'default') {
  const input = String(workerId || 'default');
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bucket = (hash >>> 0) % WORKER_BUCKET_COUNT;
  return `bucket-${bucket}`;
}

/**
 * Enforce that every registered metric uses only allowlisted labels and never high-cardinality IDs.
 * @param {import('prom-client').Registry} registry
 */
export async function assertMetricLabelCompliance(registry) {
  const allowed = new Set(ALLOWED_METRIC_LABELS);
  const forbidden = new Set(
    FORBIDDEN_METRIC_LABELS.map((label) => label.toLowerCase())
  );

  for (const instrument of registry.getMetricsAsArray()) {
    for (const label of instrument.labelNames || []) {
      if (forbidden.has(label.toLowerCase()) || !allowed.has(label)) {
        throw new Error(
          `Metric "${instrument.name}" declares disallowed label "${label}".`
        );
      }
    }
  }

  const metrics = await registry.getMetricsAsJSON();
  for (const metric of metrics) {
    const isHistogram = metric.type === 'histogram';
    for (const valueEntry of metric.values || []) {
      for (const label of Object.keys(valueEntry.labels || {})) {
        if (isHistogram && label === 'le') {
          continue;
        }
        if (forbidden.has(label.toLowerCase()) || !allowed.has(label)) {
          throw new Error(
            `Metric "${metric.name}" emitted disallowed label "${label}".`
          );
        }
      }
    }
  }
}

async function defaultCountJobsByStatus() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return null;
  }

  const counts = {};
  await Promise.all(
    JOB_STATUSES.map(async (status) => {
      const res = await mongoose.connection.db.command({
        count: 'jobs',
        query: { status },
      });
      counts[status] = res.n ?? 0;
    })
  );
  return counts;
}

/**
 * Create an isolated Prometheus Registry and QueueLens worker metric instruments.
 */
export function createWorkerMetrics({
  workerId = 'default',
  countJobsByStatus = defaultCountJobsByStatus,
} = {}) {
  const registry = new Registry();
  const workerBucket = bucketWorkerId(workerId);

  const claimDurationSeconds = new Histogram({
    name: 'queuelens_job_claim_duration_seconds',
    help: 'Duration of worker atomic claim attempts in seconds.',
    labelNames: ['outcome', 'worker_id'],
    buckets: [0.002, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
    registers: [registry],
  });

  const handlerDurationSeconds = new Histogram({
    name: 'queuelens_job_handler_duration_seconds',
    help: 'Duration of claimed job execution and outcome persistence in seconds.',
    labelNames: ['type', 'outcome', 'worker_id'],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
    registers: [registry],
  });

  const retriesTotal = new Counter({
    name: 'queuelens_job_retries_total',
    help: 'Total number of retries scheduled across failed and lease-expired jobs.',
    labelNames: ['type', 'worker_id'],
    registers: [registry],
  });

  const dlqTotal = new Counter({
    name: 'queuelens_job_dlq_total',
    help: 'Total number of jobs moved to the Dead Letter Queue.',
    labelNames: ['type', 'outcome', 'worker_id'],
    registers: [registry],
  });

  const leaseRecoveriesTotal = new Counter({
    name: 'queuelens_lease_recoveries_total',
    help: 'Total number of expired active leases recovered.',
    labelNames: ['outcome', 'worker_id'],
    registers: [registry],
  });

  const queueDepth = new Gauge({
    name: 'queuelens_queue_depth',
    help: 'Current count of jobs by status using index-backed count queries.',
    labelNames: ['status'],
    registers: [registry],
    async collect() {
      const counts = await countJobsByStatus();
      if (!counts) {
        return;
      }
      for (const status of JOB_STATUSES) {
        this.set({ status }, counts[status] ?? 0);
      }
    },
  });

  // Prime zero-value series so initial compliance inspection covers all labelNames
  queueDepth.set({ status: 'queued' }, 0);
  claimDurationSeconds.observe({ outcome: 'empty', worker_id: workerBucket }, 0);
  handlerDurationSeconds.observe(
    { type: 'SEND_EMAIL', outcome: 'completed', worker_id: workerBucket },
    0
  );
  retriesTotal.inc({ type: 'SEND_EMAIL', worker_id: workerBucket }, 0);
  dlqTotal.inc({ type: 'SEND_EMAIL', outcome: 'exhausted', worker_id: workerBucket }, 0);
  leaseRecoveriesTotal.inc({ outcome: 'requeued', worker_id: workerBucket }, 0);

  return {
    registry,
    workerBucket,
    recordClaim({ durationSeconds, outcome }) {
      claimDurationSeconds.observe(
        { outcome, worker_id: workerBucket },
        durationSeconds
      );
    },
    recordHandler({ type, outcome, durationSeconds }) {
      handlerDurationSeconds.observe(
        { type, outcome, worker_id: workerBucket },
        durationSeconds
      );
    },
    recordRetry({ type }) {
      retriesTotal.inc({ type, worker_id: workerBucket });
    },
    recordDlq({ type, outcome }) {
      dlqTotal.inc({ type, outcome, worker_id: workerBucket });
    },
    recordLeaseRecovery({ outcome }) {
      leaseRecoveriesTotal.inc({ outcome, worker_id: workerBucket });
    },
  };
}
