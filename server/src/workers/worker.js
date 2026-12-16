import os from 'node:os';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { logger } from '../utils/logger.js';

async function startWorker() {
  const env = getEnv();
  const workerId = `${os.hostname()}-${process.pid}`;

  await connectDatabase(env.MONGODB_URI, { logger });
  logger.info(
    {
      event: 'worker.started',
      workerId,
      concurrency: env.WORKER_CONCURRENCY,
      pollIntervalMs: env.JOB_POLL_INTERVAL_MS,
    },
    'worker.started'
  );

  const keepAlive = setInterval(() => {}, 60_000);

  const shutdown = async (signal) => {
    logger.info({ event: 'worker.shutdown_started', workerId, signal }, 'worker.shutdown_started');
    clearInterval(keepAlive);
    await disconnectDatabase();
    logger.info({ event: 'worker.shutdown_completed', workerId }, 'worker.shutdown_completed');
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startWorker().catch((error) => {
  logger.error({ err: error }, 'worker.startup_failed');
  process.exit(1);
});
