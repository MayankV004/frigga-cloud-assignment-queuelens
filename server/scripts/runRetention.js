import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { getEnv } from '../src/config/env.js';
import { runRetentionCleanup } from '../src/services/retentionService.js';
import { logger } from '../src/utils/logger.js';

async function main() {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI, { logger });

  try {
    const summary = await runRetentionCleanup({
      completedDays: env.RETENTION_COMPLETED_DAYS,
      deadDays: env.RETENTION_DEAD_DAYS,
      idempotencyHours: env.RETENTION_IDEMPOTENCY_HOURS,
      batchSize: env.RETENTION_BATCH_SIZE,
      batchPauseMs: env.RETENTION_BATCH_PAUSE_MS,
      logger,
    });
    logger.info(summary, 'retention.cli_completed');
  } finally {
    await disconnectDatabase();
  }
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch(async (error) => {
    logger.error({ err: error }, 'retention.cli_failed');
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  });
