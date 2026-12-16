import mongoose from 'mongoose';
import { getHandler } from '../jobs/registry.js';
import { Job } from '../models/Job.js';
import { assertWithinPayloadLimit } from '../schemas/handlerSchemas.js';
import { recordJobEvent } from '../services/eventService.js';

/**
 * Execute a claimed job outside any transaction and persist completion with lock-token CAS.
 * Retry, DLQ, and heartbeat/lease recovery extensions are added in P3.
 */
export async function processClaimedJob(
  job,
  {
    workerId,
    maxPayloadBytes = 16384,
    handlerTimeoutMs = 30000,
    nowFn = () => new Date(),
    logger,
  }
) {
  const startedMs = Date.now();
  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error(`Handler timed out after ${handlerTimeoutMs}ms.`));
  }, handlerTimeoutMs);

  let result;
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
    logger?.error(
      {
        event: 'job.failed',
        jobId: job._id.toString(),
        workerId,
        attempt: job.attemptsMade,
        timedOut,
        durationMs: Date.now() - startedMs,
        errorMessage: error?.message,
      },
      'job.failed'
    );
    return { status: 'failed', error };
  } finally {
    clearTimeout(timeoutId);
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
