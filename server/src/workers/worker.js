import os from 'node:os';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { createMetricsServer } from '../metrics/metricsServer.js';
import { createWorkerMetrics } from '../metrics/workerMetrics.js';
import { logger } from '../utils/logger.js';
import { registerShutdownHandlers } from './shutdown.js';
import { createWorkerLoop } from './workerLoop.js';

async function startWorker() {
  const env = getEnv();
  const workerId = `${os.hostname()}-${process.pid}`;

  await connectDatabase(env.MONGODB_URI, { logger });

  const metrics = env.METRICS_ENABLED
    ? createWorkerMetrics({ workerId })
    : null;
  let metricsServer = null;

  if (metrics) {
    metricsServer = createMetricsServer({
      registry: metrics.registry,
      authToken: env.METRICS_AUTH_TOKEN,
      host: env.METRICS_HOST,
      port: env.METRICS_PORT,
      logger,
    });
    const bound = await metricsServer.start();
    logger.info(
      {
        event: 'worker.metrics_started',
        host: bound.host,
        port: bound.port,
        workerBucket: metrics.workerBucket,
      },
      'worker.metrics_started'
    );
  }

  const loop = createWorkerLoop({
    workerId,
    concurrency: env.WORKER_CONCURRENCY,
    pollIntervalMs: env.JOB_POLL_INTERVAL_MS,
    leaseMs: env.JOB_LEASE_MS,
    heartbeatMs: env.JOB_HEARTBEAT_MS,
    leaseRecoveryIntervalMs: env.LEASE_RECOVERY_INTERVAL_MS,
    leaseRecoveryBatchSize: env.LEASE_RECOVERY_BATCH_SIZE,
    handlerTimeoutMs: env.JOB_HANDLER_TIMEOUT_MS,
    maxPayloadBytes: env.JOB_MAX_PAYLOAD_BYTES,
    shutdownGraceMs: env.WORKER_SHUTDOWN_GRACE_MS,
    retentionEnabled: env.RETENTION_ENABLED,
    retentionIntervalMs: env.RETENTION_INTERVAL_MS,
    retentionCompletedDays: env.RETENTION_COMPLETED_DAYS,
    retentionDeadDays: env.RETENTION_DEAD_DAYS,
    retentionIdempotencyHours: env.RETENTION_IDEMPOTENCY_HOURS,
    retentionBatchSize: env.RETENTION_BATCH_SIZE,
    retentionBatchPauseMs: env.RETENTION_BATCH_PAUSE_MS,
    metrics,
    logger,
  });

  loop.start();

  logger.info(
    {
      event: 'worker.started',
      workerId,
      concurrency: env.WORKER_CONCURRENCY,
      pollIntervalMs: env.JOB_POLL_INTERVAL_MS,
      leaseRecoveryIntervalMs: env.LEASE_RECOVERY_INTERVAL_MS,
    },
    'worker.started'
  );

  registerShutdownHandlers({
    loop,
    metricsServer,
    disconnectDatabase,
    workerId,
    logger,
  });
}

startWorker().catch((error) => {
  logger.error({ err: error }, 'worker.startup_failed');
  process.exit(1);
});
