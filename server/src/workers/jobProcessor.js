import mongoose from 'mongoose';
import { getHandler } from '../jobs/registry.js';
import { Job } from '../models/Job.js';
import { assertWithinPayloadLimit } from '../schemas/handlerSchemas.js';
import { recordJobEvent } from '../services/eventService.js';
import { DEFAULT_MAX_BACKOFF_MS } from '../utils/backoff.js';
import { startHeartbeat } from './heartbeat.js';
import { applyFailureOrExpiryTransition } from './jobTransitions.js';

/**
 * Execute a claimed job outside any transaction with heartbeat and timeout guards,
 * then persist completion or retry/DLQ transitions using lock-token CAS.
 */
export async function processClaimedJob(
  job,
  {
    workerId,
    leaseMs = 15000,
    heartbeatMs = 5000,
    maxPayloadBytes = 16384,
    handlerTimeoutMs = 30000,
    maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
    nowFn = () => new Date(),
    metrics = null,
    logger,
  }
) {
  const startedMs = Date.now();
  const startedPerf = performance.now();
  const controller = new AbortController();
  let timedOut = false;
  let ownershipLost = false;

  const heartbeat = startHeartbeat({
    jobId: job._id,
    workerId,
    lockToken: job.lockToken,
    leaseMs,
    heartbeatMs,
    nowFn,
    logger,
    onOwnershipLost: () => {
      ownershipLost = true;
      controller.abort(new Error('Lease ownership lost.'));
    },
  });

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort(
      new Error(`Handler timed out after ${handlerTimeoutMs}ms.`)
    );
  }, handlerTimeoutMs);

  let result;
  let handlerError = null;

  try {
    const handler = getHandler(job.type);
    result = await handler(job.payload, {
      jobId: job._id.toString(),
      attempt: job.attemptsMade,
      generation: job.retryGeneration,
      signal: controller.signal,
      logger,
    });
    assertWithinPayloadLimit(result, maxPayloadBytes);
  } catch (error) {
    handlerError = error;
  } finally {
    heartbeat.stop();
    clearTimeout(timeoutId);
  }

  if (handlerError) {
    if (ownershipLost) {
      metrics?.recordHandler({
        type: job.type,
        outcome: 'ownership_lost',
        durationSeconds: (performance.now() - startedPerf) / 1000,
      });
      logger?.warn(
        {
          event: 'job.ownership_lost',
          jobId: job._id.toString(),
          workerId,
          attempt: job.attemptsMade,
          durationMs: Date.now() - startedMs,
        },
        'job.ownership_lost'
      );
      return { status: 'ownership_lost', job: null };
    }

    const failedAt = nowFn();
    const failureMessage = timedOut
      ? `Handler timed out after ${handlerTimeoutMs}ms.`
      : handlerError?.message || 'Job execution failed.';

    logger?.error(
      {
        event: 'job.failed',
        jobId: job._id.toString(),
        workerId,
        attempt: job.attemptsMade,
        timedOut,
        durationMs: Date.now() - startedMs,
        errorMessage: failureMessage,
      },
      'job.failed'
    );

    const session = await mongoose.startSession();
    let updated = null;

    try {
      await session.withTransaction(async () => {
        updated = await applyFailureOrExpiryTransition({
          filter: {
            _id: job._id,
            status: 'active',
            lockedBy: workerId,
            lockToken: job.lockToken,
          },
          job,
          now: failedAt,
          reasonEventType: 'JOB_FAILED',
          reasonMessage: `Attempt ${job.attemptsMade} failed: ${failureMessage}`,
          errorMessage: failureMessage,
          metadata: {
            workerId,
            timedOut,
            durationMs: Date.now() - startedMs,
          },
          maxBackoffMs,
          session,
        });
      });
    } finally {
      await session.endSession();
    }

    if (!updated) {
      metrics?.recordHandler({
        type: job.type,
        outcome: 'stale_lock',
        durationSeconds: (performance.now() - startedPerf) / 1000,
      });
      logger?.warn(
        {
          event: 'job.stale_lock',
          jobId: job._id.toString(),
          workerId,
          attempt: job.attemptsMade,
        },
        'job.stale_lock'
      );
      return { status: 'stale_lock', job: null };
    }

    if (updated.status === 'queued') {
      metrics?.recordHandler({
        type: job.type,
        outcome: timedOut ? 'timeout' : 'retry',
        durationSeconds: (performance.now() - startedPerf) / 1000,
      });
      metrics?.recordRetry({ type: updated.type });
      logger?.info(
        {
          event: 'job.retry_scheduled',
          jobId: updated._id.toString(),
          workerId,
          attempt: updated.attemptsMade,
          nextRunAt: updated.runAt,
        },
        'job.retry_scheduled'
      );
      return { status: 'retry_scheduled', job: updated, error: handlerError };
    }

    metrics?.recordHandler({
      type: job.type,
      outcome: timedOut ? 'timeout' : 'dead',
      durationSeconds: (performance.now() - startedPerf) / 1000,
    });
    metrics?.recordDlq({ type: updated.type, outcome: 'exhausted' });
    logger?.warn(
      {
        event: 'job.dead',
        jobId: updated._id.toString(),
        workerId,
        attempt: updated.attemptsMade,
      },
      'job.dead'
    );
    return { status: 'dead', job: updated, error: handlerError };
  }

  const completedAt = nowFn();
  const session = await mongoose.startSession();
  let outcome = { status: 'stale_lock', job: null };

  try {
    await session.withTransaction(async () => {
      outcome = { status: 'stale_lock', job: null };

      const updated = await Job.findOneAndUpdate(
        {
          _id: job._id,
          status: 'active',
          lockedBy: workerId,
          lockToken: job.lockToken,
        },
        {
          $set: {
            status: 'completed',
            result,
            completedAt,
          },
          $unset: {
            lockedBy: '',
            lockToken: '',
            lockedUntil: '',
            lastError: '',
          },
        },
        { returnDocument: 'after', session }
      );

      if (!updated) {
        return;
      }

      await recordJobEvent(
        {
          jobId: updated._id,
          userId: updated.createdBy,
          eventType: 'JOB_COMPLETED',
          message: `Completed on attempt ${updated.attemptsMade}`,
          attempt: updated.attemptsMade,
          generation: updated.retryGeneration,
          metadata: { workerId, durationMs: Date.now() - startedMs },
        },
        { session }
      );

      outcome = { status: 'completed', job: updated };
    });
  } finally {
    await session.endSession();
  }

  if (outcome.status === 'completed') {
    metrics?.recordHandler({
      type: job.type,
      outcome: 'completed',
      durationSeconds: (performance.now() - startedPerf) / 1000,
    });
    logger?.info(
      {
        event: 'job.completed',
        jobId: job._id.toString(),
        workerId,
        attempt: job.attemptsMade,
        durationMs: Date.now() - startedMs,
      },
      'job.completed'
    );
  } else {
    metrics?.recordHandler({
      type: job.type,
      outcome: 'stale_lock',
      durationSeconds: (performance.now() - startedPerf) / 1000,
    });
    logger?.warn(
      {
        event: 'job.stale_lock',
        jobId: job._id.toString(),
        workerId,
        attempt: job.attemptsMade,
      },
      'job.stale_lock'
    );
  }

  return outcome;
}
