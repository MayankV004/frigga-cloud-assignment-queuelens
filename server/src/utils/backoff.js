export const DEFAULT_MAX_BACKOFF_MS = 60_000;

/**
 * Compute capped exponential retry delay in milliseconds.
 * Formula: min(backoffMs * 2^(attempt - 1), maxBackoffMs).
 * @param {{ attempt: number, backoffMs: number, maxBackoffMs?: number }} params
 */
export function calculateRetryDelayMs({
  attempt,
  backoffMs,
  maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
}) {
  if (!Number.isInteger(attempt) || attempt < 1) {
    throw new Error('attempt must be a positive integer.');
  }
  if (!Number.isInteger(backoffMs) || backoffMs < 1) {
    throw new Error('backoffMs must be a positive integer.');
  }
  if (!Number.isInteger(maxBackoffMs) || maxBackoffMs < 1) {
    throw new Error('maxBackoffMs must be a positive integer.');
  }

  const raw = backoffMs * 2 ** (attempt - 1);
  return Math.min(raw, maxBackoffMs);
}

/**
 * Compute the next eligible runAt Date from now and retry attempt.
 */
export function computeNextRunAt({
  now = new Date(),
  attempt,
  backoffMs,
  maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
}) {
  const delayMs = calculateRetryDelayMs({
    attempt,
    backoffMs,
    maxBackoffMs,
  });
  return new Date(now.getTime() + delayMs);
}
