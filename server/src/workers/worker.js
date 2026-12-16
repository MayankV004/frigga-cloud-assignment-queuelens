import os from 'node:os';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { createWorkerLoop } from './workerLoop.js';

async function startWorker() {
  const env = getEnv();
  const workerId = `${os.hostname()}-${process.pid}`;

  await connectDatabase(env.MONGODB_URI, { logger });

  const loop = createWorkerLoop({
    workerId,
    concurrency: env.WORKER_CONCURRENCY,
    pollIntervalMs: env.JOB_POLL_INTERVAL_MS,
    leaseMs: env.JOB_LEASE_MS,
    handlerTimeoutMs: env.JOB_HANDLER_TIMEOUT_MS,
    maxPayloadBytes: env.JOB_MAX_PAYLOAD_BYTES,
    shutdownGraceMs: env.WORKER_SHUTDOWN_GRACE_MS,
    logger,
  });

  loop.start();

  logger.info(
    {
      event: 'worker.started',
      workerId,
      concurrency: env.WORKER_CONCURRENCY,
      pollIntervalMs: env.JOB_POLL_INTERVAL_MS,
    },
    'worker.started'
  );

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    logger.info(
      { event: 'worker.shutdown_started', workerId, signal },
      'worker.shutdown_started'
    );

    await loop.stop();
    await disconnectDatabase();

    logger.info(
      { event: 'worker.shutdown_completed', workerId },
      'worker.shutdown_completed'
    );
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startWorker().catch((error) => {
  logger.error({ err: error }, 'worker.startup_failed');
  process.exit(1);
});
