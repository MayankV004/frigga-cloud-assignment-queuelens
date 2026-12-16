import { Job } from '../models/Job.js';
import { recordJobEvent } from '../services/eventService.js';
import {
  calculateRetryDelayMs,
  DEFAULT_MAX_BACKOFF_MS,
} from '../utils/backoff.js';

export const ALLOWED_JOB_TRANSITIONS = Object.freeze({
  queued: Object.freeze(['active']),
  active: Object.freeze(['completed', 'queued', 'dead']),
  completed: Object.freeze([]),
  dead: Object.freeze(['queued']),
});

/**
 * Return true when transitioning between two job statuses is permitted by the state machine.
 */
export function canTransitionJobStatus(fromStatus, toStatus) {
  return Boolean(ALLOWED_JOB_TRANSITIONS[fromStatus]?.includes(toStatus));
}

/**
 * Determine whether a failed or expired active attempt schedules a retry or moves to dead-letter.
 * Note: maxAttempts includes the initial attempt.
 */
export function resolveFailureOutcome({
  attemptsMade,
  maxAttempts,
  backoffMs,
  maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
  now = new Date(),
}) {
  const attemptsRemain = attemptsMade < maxAttempts;
  if (!attemptsRemain) {
    return {
      attemptsRemain: false,
      nextStatus: 'dead',
      delayMs: 0,
      nextRunAt: null,
    };
  }

  const delayMs = calculateRetryDelayMs({
    attempt: attemptsMade,
    backoffMs,
    maxBackoffMs,
  });

  return {
    attemptsRemain: true,
    nextStatus: 'queued',
    delayMs,
    nextRunAt: new Date(now.getTime() + delayMs),
  };
}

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
  const { attemptsRemain, nextStatus, delayMs, nextRunAt } = resolveFailureOutcome({
    attemptsMade: job.attemptsMade,
    maxAttempts: job.maxAttempts,
    backoffMs: job.backoffMs,
    maxBackoffMs,
    now,
  });

  const updateSet = {
    status: nextStatus,
    lastError: safeError,
    ...(nextRunAt ? { runAt: nextRunAt } : {}),
    ...(nextStatus === 'dead' ? { deadAt: now } : {}),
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
