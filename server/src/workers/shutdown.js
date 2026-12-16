/**
 * Register SIGINT and SIGTERM graceful shutdown handlers for the worker process.
 */
export function registerShutdownHandlers({
  loop,
  metricsServer = null,
  disconnectDatabase,
  workerId,
  logger,
  exit = process.exit,
}) {
  let shuttingDown = false;

  const shutdown = async (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    logger?.info(
      { event: 'worker.shutdown_started', workerId, signal },
      'worker.shutdown_started'
    );

    try {
      await loop.stop();
      if (metricsServer) {
        await metricsServer.stop();
      }
      await disconnectDatabase();
      logger?.info(
        { event: 'worker.shutdown_completed', workerId },
        'worker.shutdown_completed'
      );
      exit(0);
    } catch (error) {
      logger?.error(
        { event: 'worker.shutdown_failed', workerId, err: error },
        'worker.shutdown_failed'
      );
      exit(1);
    }
  };

  const onSigint = () => void shutdown('SIGINT');
  const onSigterm = () => void shutdown('SIGTERM');

  process.on('SIGINT', onSigint);
  process.on('SIGTERM', onSigterm);

  return {
    shutdown,
    unregister: () => {
      process.off('SIGINT', onSigint);
      process.off('SIGTERM', onSigterm);
    },
  };
}
