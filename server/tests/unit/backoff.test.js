import { describe, expect, it } from 'vitest';
import {
  calculateRetryDelayMs,
  computeNextRunAt,
} from '../../src/utils/backoff.js';

describe('backoff retry policy', () => {
  it('computes capped exponential backoff delays', () => {
    expect(calculateRetryDelayMs({ attempt: 1, backoffMs: 2000 })).toBe(2000);
    expect(calculateRetryDelayMs({ attempt: 2, backoffMs: 2000 })).toBe(4000);
    expect(calculateRetryDelayMs({ attempt: 3, backoffMs: 2000 })).toBe(8000);
    expect(calculateRetryDelayMs({ attempt: 5, backoffMs: 2000 })).toBe(32000);
    expect(calculateRetryDelayMs({ attempt: 6, backoffMs: 2000 })).toBe(60000);
    expect(calculateRetryDelayMs({ attempt: 10, backoffMs: 2000 })).toBe(60000);
  });

  it('respects custom maxBackoffMs cap and computes next runAt deterministically', () => {
    const now = new Date('2026-12-16T00:00:00.000Z');
    const next = computeNextRunAt({
      now,
      attempt: 3,
      backoffMs: 1000,
      maxBackoffMs: 3000,
    });

    expect(next.toISOString()).toBe('2026-12-16T00:00:03.000Z');
  });

  it('rejects invalid attempt or backoff settings', () => {
    expect(() =>
      calculateRetryDelayMs({ attempt: 0, backoffMs: 2000 })
    ).toThrow(/attempt/);
    expect(() =>
      calculateRetryDelayMs({ attempt: 1.5, backoffMs: 2000 })
    ).toThrow(/attempt/);
    expect(() =>
      calculateRetryDelayMs({ attempt: 1, backoffMs: 0 })
    ).toThrow(/backoffMs/);
  });
});
