import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { getEnv } from './config/env.js';
import { logger } from './utils/logger.js';

async function startServer() {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI, { logger });

  const app = createApp({ env });
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'api.started');
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'api.shutdown_started');
    server.close(async () => {
      await disconnectDatabase();
      logger.info('api.shutdown_completed');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  logger.error({ err: error }, 'api.startup_failed');
  process.exit(1);
});
