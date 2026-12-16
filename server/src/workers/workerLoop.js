import { claimNextJob } from './claimNextJob.js';
import { processClaimedJob } from './jobProcessor.js';
import { recoverExpiredLeases } from './leaseRecovery.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Create a bounded-concurrency worker loop with sequential per-tick claiming
 * and an independent LeaseRecovery timer decoupled from claim-slot availability.
 */
export function createWorkerLoop({
  workerId,
  concurrency,
  pollIntervalMs,
  leaseMs,
  heartbeatMs = 5000,
  leaseRecoveryIntervalMs = 5000,
  leaseRecoveryBatchSize = 20,
  handlerTimeoutMs,
  maxPayloadBytes,
  shutdownGraceMs = 10000,
  nowFn = () => new Date(),
  logger,
}) {
  const activeTasks = new Set();
  let stopping = false;
  let tickRunning = false;
  let recoveryRunning = false;
  let pollTimer = null;
  let recoveryTimer = null;

  async function runRecoveryPass() {
    if (stopping || recoveryRunning) {
      return null;
    }

    recoveryRunning = true;
    try {
      return await recoverExpiredLeases({
        batchSize: leaseRecoveryBatchSize,
        nowFn,
        logger,
      });
    } catch (error) {
      logger?.error({ err: error, workerId }, 'worker.lease_recovery_error');
      return null;
    } finally {
      recoveryRunning = false;
    }
  }

  async function runTick() {
    if (stopping || tickRunning) {
      return;
    }

    tickRunning = true;
    try {
      const freeSlots = concurrency - activeTasks.size;
      for (let i = 0; i < freeSlots; i += 1) {
        if (stopping) {
          break;
        }

        const job = await claimNextJob({
          workerId,
          leaseMs,
          now: nowFn(),
        });
        if (!job) {
          break;
        }

        logger?.info(
          {
            event: 'job.claimed',
            jobId: job._id.toString(),
            workerId,
            attempt: job.attemptsMade,
            type: job.type,
          },
          'job.claimed'
        );

        const taskPromise = processClaimedJob(job, {
          workerId,
          leaseMs,
          heartbeatMs,
          maxPayloadBytes,
          handlerTimeoutMs,
          nowFn,
          logger,
        }).finally(() => {
          activeTasks.delete(taskPromise);
        });

        activeTasks.add(taskPromise);
      }
    } catch (error) {
      logger?.error({ err: error, workerId }, 'worker.poll_error');
    } finally {
      tickRunning = false;
    }
  }

  function start() {
    if (!pollTimer) {
      pollTimer = setInterval(() => {
        void runTick();
      }, pollIntervalMs);
      void runTick();
    }
    if (!recoveryTimer) {
      recoveryTimer = setInterval(() => {
        void runRecoveryPass();
      }, leaseRecoveryIntervalMs);
    }
  }

  async function stop() {
    stopping = true;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (recoveryTimer) {
      clearInterval(recoveryTimer);
      recoveryTimer = null;
    }

    if (activeTasks.size > 0) {
      await Promise.race([
        Promise.allSettled([...activeTasks]),
        sleep(shutdownGraceMs),
      ]);
    }
  }

  return {
    start,
    stop,
    runTick,
    runRecoveryPass,
    getActiveCount: () => activeTasks.size,
  };
}
