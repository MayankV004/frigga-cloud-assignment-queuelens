import { describe, expect, it } from 'vitest';
import { sanitizeErrorMessage } from '../../src/workers/jobTransitions.js';

describe('jobState and transition helpers', () => {
  it('sanitizes and bounds lastError messages to 2000 characters', () => {
    expect(sanitizeErrorMessage('')).toBe('Job execution failed.');
    expect(sanitizeErrorMessage(null)).toBe('Job execution failed.');
    expect(sanitizeErrorMessage('  boom  ')).toBe('boom');
    expect(sanitizeErrorMessage('x'.repeat(2500))).toHaveLength(2000);
  });
});
