const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validate a basic email address format matching backend expectations.
 * @param {string} value
 */
export function isValidEmail(value) {
  return EMAIL_RE.test(String(value || '').trim());
}

/**
 * Parse a non-empty string as a strict base-10 integer within optional bounds.
 * Returns null when the input is blank, non-integer, or out of range.
 * @param {string | number} value
 * @param {{ min?: number, max?: number }} [bounds]
 */
export function parseStrictInteger(value, { min, max } = {}) {
  const text = String(value ?? '').trim();
  if (!text || !/^-?\d+$/.test(text)) {
    return null;
  }
  const num = Number(text);
  if (!Number.isSafeInteger(num)) {
    return null;
  }
  if (min !== undefined && num < min) {
    return null;
  }
  if (max !== undefined && num > max) {
    return null;
  }
  return num;
}
