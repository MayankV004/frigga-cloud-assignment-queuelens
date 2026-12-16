import { runRetentionCleanup } from '../services/retentionService.js';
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
  retentionEnabled = true,
  retentionIntervalMs = 3600000,
  retentionCompletedDays = 30,
  retentionDeadDays = 90,
  retentionIdempotencyHours = 24,
  retentionBatchSize = 100,
  retentionBatchPauseMs = 50,
  metrics = null,
  nowFn = () => new Date(),
  logger,
}) {
  const activeTasks = new Set();
  let stopping = false;
  let tickRunning = false;
  let recoveryRunning = false;
  let retentionRunning = false;
  let pollTimer = null;
  let recoveryTimer = null;
  let retentionTimer = null;

  async function runRecoveryPass() {
    if (stopping || recoveryRunning) {
      return null;
    }

    recoveryRunning = true;
    try {
      return await recoverExpiredLeases({
        batchSize: leaseRecoveryBatchSize,
        nowFn,
        metrics,
        logger,
      });
    } catch (error) {
      logger?.error({ err: error, workerId }, 'worker.lease_recovery_error');
      return null;
    } finally {
      recoveryRunning = false;
    }
  }

  async function runRetentionPass() {
    if (!retentionEnabled || stopping || retentionRunning) {
      return null;
    }

    retentionRunning = true;
    try {
      return await runRetentionCleanup({
        now: nowFn(),
        completedDays: retentionCompletedDays,
        deadDays: retentionDeadDays,
        idempotencyHours: retentionIdempotencyHours,
        batchSize: retentionBatchSize,
        batchPauseMs: retentionBatchPauseMs,
        logger,
      });
    } catch (error) {
      logger?.error({ err: error, workerId }, 'worker.retention_cleanup_error');
      return null;
    } finally {
      retentionRunning = false;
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

        const claimStart = performance.now();
        let job = null;
        try {
          job = await claimNextJob({
            workerId,
            leaseMs,
            now: nowFn(),
          });
          metrics?.recordClaim({
            durationSeconds: (performance.now() - claimStart) / 1000,
            outcome: job ? 'claimed' : 'empty',
          });
        } catch (claimErr) {
          metrics?.recordClaim({
            durationSeconds: (performance.now() - claimStart) / 1000,
            outcome: 'error',
          });
          throw claimErr;
        }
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
          metrics,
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
    if (retentionEnabled && !retentionTimer) {
      retentionTimer = setInterval(() => {
        void runRetentionPass();
      }, retentionIntervalMs);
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
    if (retentionTimer) {
      clearInterval(retentionTimer);
      retentionTimer = null;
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
    runRetentionPass,
    getActiveCount: () => activeTasks.size,
  };
}
