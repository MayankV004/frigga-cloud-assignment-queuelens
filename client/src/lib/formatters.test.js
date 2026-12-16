import { describe, expect, it } from 'vitest';
import {
  formatDateTime,
  formatPriority,
  formatRelativeTime,
  formatSuccessRate,
  localDateTimeToUtcIso,
} from './formatters.js';

describe('formatters', () => {
  it('formats successRate with null rendered as an em dash', () => {
    expect(formatSuccessRate(null)).toBe('—');
    expect(formatSuccessRate(undefined)).toBe('—');
    expect(formatSuccessRate(0)).toBe('0%');
    expect(formatSuccessRate(87.5)).toBe('87.5%');
  });

  it('formats priorities and invalid/missing timestamps safely', () => {
    expect(formatPriority(5)).toBe('5 · Critical');
    expect(formatPriority(1)).toBe('1 · Lowest');
    expect(formatPriority(9)).toBe('9');

    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
    expect(formatDateTime('2026-12-16T10:00:00.000Z')).not.toBe('—');

    const nowMs = Date.parse('2026-12-16T10:05:00.000Z');
    expect(formatRelativeTime(null, nowMs)).toBe('—');
    expect(formatRelativeTime('2026-12-16T10:04:55.000Z', nowMs)).toBe(
      'just now'
    );
    expect(formatRelativeTime('2026-12-16T10:02:00.000Z', nowMs)).toContain(
      '3 minutes ago'
    );
  });

  it('converts datetime-local values to UTC ISO strings or returns null when blank', () => {
    expect(localDateTimeToUtcIso('')).toBeNull();
    expect(localDateTimeToUtcIso('   ')).toBeNull();

    const input = '2026-12-16T14:30';
    const expected = new Date(input).toISOString();
    expect(localDateTimeToUtcIso(input)).toBe(expected);

    expect(() => localDateTimeToUtcIso('invalid-date')).toThrow(
      'Please enter a valid date and time.'
    );
  });
});
