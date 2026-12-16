import { Job } from '../models/Job.js';
import { recordJobEvent } from '../services/eventService.js';
import {
  calculateRetryDelayMs,
  DEFAULT_MAX_BACKOFF_MS,
} from '../utils/backoff.js';

export function sanitizeErrorMessage(message, fallback = 'Job execution failed.') {
  const text = typeof message === 'string' && message.trim() ? message.trim() : fallback;
  return text.slice(0, 2000);
}

/**
 * Persist an active job's failure or lease-expiry transition (retry or dead-letter)
 * inside an active transaction, guarded by the supplied Mongoose filter.
 */
export async function applyFailureOrExpiryTransition({
  filter,
  job,
  now,
  reasonEventType,
  reasonMessage,
  errorMessage,
  metadata = {},
  maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
  session,
}) {
  const safeError = sanitizeErrorMessage(errorMessage);
  const attemptsRemain = job.attemptsMade < job.maxAttempts;

  let nextStatus;
  let nextRunAt = null;
  let delayMs = 0;

  if (attemptsRemain) {
    nextStatus = 'queued';
    delayMs = calculateRetryDelayMs({
      attempt: job.attemptsMade,
      backoffMs: job.backoffMs,
      maxBackoffMs,
    });
    nextRunAt = new Date(now.getTime() + delayMs);
  } else {
    nextStatus = 'dead';
  }

  const updateSet = {
    status: nextStatus,
    lastError: safeError,
    ...(nextRunAt ? { runAt: nextRunAt } : {}),
  };

  const updated = await Job.findOneAndUpdate(
    filter,
    {
      $set: updateSet,
      $unset: {
        lockedBy: '',
        lockToken: '',
        lockedUntil: '',
      },
    },
    { returnDocument: 'after', session }
  );

  if (!updated) {
    return null;
  }

  await recordJobEvent(
    {
      jobId: updated._id,
      userId: updated.createdBy,
      eventType: reasonEventType,
      message: reasonMessage,
      attempt: updated.attemptsMade,
      generation: updated.retryGeneration,
      metadata,
    },
    { session }
  );

  if (attemptsRemain) {
    await recordJobEvent(
      {
        jobId: updated._id,
        userId: updated.createdBy,
        eventType: 'RETRY_SCHEDULED',
        message: `Retry scheduled in ${delayMs}ms (attempt ${updated.attemptsMade + 1}/${updated.maxAttempts})`,
        attempt: updated.attemptsMade,
        generation: updated.retryGeneration,
        metadata: {
          ...metadata,
          delayMs,
          nextRunAt: nextRunAt.toISOString(),
        },
      },
      { session }
    );
  } else {
    await recordJobEvent(
      {
        jobId: updated._id,
        userId: updated.createdBy,
        eventType: 'JOB_MOVED_TO_DLQ',
        message: `Moved to Dead Letter Queue after ${updated.attemptsMade} attempt(s)`,
        attempt: updated.attemptsMade,
        generation: updated.retryGeneration,
        metadata,
      },
      { session }
    );
  }

  return updated;
}
