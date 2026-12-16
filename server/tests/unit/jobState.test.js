import { describe, expect, it } from 'vitest';
import {
  ALLOWED_JOB_TRANSITIONS,
  canTransitionJobStatus,
  resolveFailureOutcome,
  sanitizeErrorMessage,
} from '../../src/workers/jobTransitions.js';

describe('jobState and transition helpers', () => {
  it('permits valid state transitions and rejects forbidden transitions', () => {
    expect(canTransitionJobStatus('queued', 'active')).toBe(true);
    expect(canTransitionJobStatus('active', 'completed')).toBe(true);
    expect(canTransitionJobStatus('active', 'queued')).toBe(true);
    expect(canTransitionJobStatus('active', 'dead')).toBe(true);
    expect(canTransitionJobStatus('dead', 'queued')).toBe(true);

    expect(canTransitionJobStatus('queued', 'completed')).toBe(false);
    expect(canTransitionJobStatus('queued', 'dead')).toBe(false);
    expect(canTransitionJobStatus('completed', 'queued')).toBe(false);
    expect(canTransitionJobStatus('completed', 'active')).toBe(false);
    expect(canTransitionJobStatus('dead', 'active')).toBe(false);
    expect(Object.keys(ALLOWED_JOB_TRANSITIONS)).toEqual([
      'queued',
      'active',
      'completed',
      'dead',
    ]);
  });

  it('treats maxAttempts as total attempts including initial claim', () => {
    const now = new Date('2026-12-16T10:00:00.000Z');

    const retryOutcome = resolveFailureOutcome({
      attemptsMade: 1,
      maxAttempts: 2,
      backoffMs: 2000,
      now,
    });
    expect(retryOutcome.attemptsRemain).toBe(true);
    expect(retryOutcome.nextStatus).toBe('queued');
    expect(retryOutcome.delayMs).toBe(2000);
    expect(retryOutcome.nextRunAt.toISOString()).toBe('2026-12-16T10:00:02.000Z');

    const deadOutcome = resolveFailureOutcome({
      attemptsMade: 2,
      maxAttempts: 2,
      backoffMs: 2000,
      now,
    });
    expect(deadOutcome).toEqual({
      attemptsRemain: false,
      nextStatus: 'dead',
      delayMs: 0,
      nextRunAt: null,
    });

    const singleAttemptDead = resolveFailureOutcome({
      attemptsMade: 1,
      maxAttempts: 1,
      backoffMs: 2000,
      now,
    });
    expect(singleAttemptDead.nextStatus).toBe('dead');
  });

  it('sanitizes and bounds lastError messages to 2000 characters', () => {
    expect(sanitizeErrorMessage('')).toBe('Job execution failed.');
    expect(sanitizeErrorMessage(null)).toBe('Job execution failed.');
    expect(sanitizeErrorMessage('  boom  ')).toBe('boom');
    expect(sanitizeErrorMessage('x'.repeat(2500))).toHaveLength(2000);
  });
});
