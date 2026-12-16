/**
 * Wait for ms milliseconds while honoring an AbortSignal.
 * @param {number} ms
 * @param {AbortSignal | undefined} signal
 */
export function waitWithAbort(ms, signal) {
  if (signal?.aborted) {
    return Promise.reject(
      signal.reason instanceof Error
        ? signal.reason
        : new DOMException('Aborted', 'AbortError')
    );
  }

  if (ms <= 0) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new DOMException('Aborted', 'AbortError')
      );
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Throw a deterministic simulated error when failUntilAttempt is configured.
 * @param {{ failUntilAttempt?: number }} payload
 * @param {number} attempt
 */
export function maybeThrowDemoFailure(payload, attempt) {
  if (
    typeof payload.failUntilAttempt === 'number' &&
    payload.failUntilAttempt > 0 &&
    attempt <= payload.failUntilAttempt
  ) {
    throw new Error(`Simulated failure on attempt ${attempt}.`);
  }
}
