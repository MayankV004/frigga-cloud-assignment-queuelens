import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { getEnv } from '../src/config/env.js';
import { logger } from '../src/utils/logger.js';

async function runMigration() {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI, { logger });
  logger.info('migration.indexes_synced');
  await disconnectDatabase();
}

runMigration()
  .then(() => {
    process.exit(0);
  })
  .catch(async (error) => {
    logger.error({ err: error }, 'migration.failed');
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  });
