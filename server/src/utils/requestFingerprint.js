import crypto from 'node:crypto';

function canonicalize(value) {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  const sorted = {};
  for (const key of Object.keys(value).sort()) {
    const entry = value[key];
    if (entry !== undefined) {
      sorted[key] = canonicalize(entry);
    }
  }
  return sorted;
}

/**
 * Compute a deterministic SHA-256 fingerprint for idempotent job creation.
 * Excludes defaulted runAt (uses null when runAt is omitted by the caller).
 * @param {{
 *   name: string,
 *   type: string,
 *   payload: Record<string, unknown>,
 *   priority: number,
 *   maxAttempts: number,
 *   backoffMs: number,
 *   runAt?: string | Date | null
 * }} input
 */
export function computeJobRequestFingerprint(input) {
  const normalized = canonicalize({
    name: input.name,
    type: input.type,
    payload: input.payload,
    priority: input.priority,
    maxAttempts: input.maxAttempts,
    backoffMs: input.backoffMs,
    runAt: input.runAt ? new Date(input.runAt).toISOString() : null,
  });

  return crypto
    .createHash('sha256')
    .update(JSON.stringify(normalized))
    .digest('hex');
}
