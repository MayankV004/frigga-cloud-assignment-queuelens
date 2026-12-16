import { claimNextJob } from './claimNextJob.js';
import { processClaimedJob } from './jobProcessor.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Create a bounded-concurrency worker loop with sequential per-tick claiming.
 */
export function createWorkerLoop({
  workerId,
  concurrency,
  pollIntervalMs,
  leaseMs,
  handlerTimeoutMs,
  maxPayloadBytes,
  shutdownGraceMs = 10000,
  logger,
}) {
  const activeTasks = new Set();
  let stopping = false;
  let tickRunning = false;
  let pollTimer = null;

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

        const job = await claimNextJob({ workerId, leaseMs });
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
          maxPayloadBytes,
          handlerTimeoutMs,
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
    if (pollTimer) {
      return;
    }
    pollTimer = setInterval(() => {
      void runTick();
    }, pollIntervalMs);
    void runTick();
  }

  async function stop() {
    stopping = true;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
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
    getActiveCount: () => activeTasks.size,
  };
}
