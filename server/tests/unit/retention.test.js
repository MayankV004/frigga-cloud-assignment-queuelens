import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { computeRetentionCutoffs } from '../../src/services/retentionService.js';

describe('retention policy cutoffs and env parsing', () => {
  it('computes exact 30d completed, 90d dead, and 24h idempotency cutoffs', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    const cutoffs = computeRetentionCutoffs({ now });

    expect(cutoffs.completedCutoff.toISOString()).toBe('2026-11-16T12:00:00.000Z');
    expect(cutoffs.deadCutoff.toISOString()).toBe('2026-09-17T12:00:00.000Z');
    expect(cutoffs.idempotencyCutoff.toISOString()).toBe('2026-12-15T12:00:00.000Z');
  });

  it('rejects non-positive or non-integer retention thresholds', () => {
    expect(() => computeRetentionCutoffs({ completedDays: 0 })).toThrow(
      'completedDays must be an integer >= 1'
    );
    expect(() => computeRetentionCutoffs({ deadDays: -1 })).toThrow(
      'deadDays must be an integer >= 1'
    );
    expect(() => computeRetentionCutoffs({ idempotencyHours: 1.5 })).toThrow(
      'idempotencyHours must be an integer >= 1'
    );
  });

  it('parses default and overridden retention env variables', () => {
    const base = {
      MONGODB_URI: 'mongodb://127.0.0.1:27017/queuelens?replicaSet=rs0',
      JWT_SECRET: 'a-very-long-test-secret-of-at-least-32-chars',
    };

    const defaults = parseEnv(base);
    expect(defaults.RETENTION_ENABLED).toBe(true);
    expect(defaults.RETENTION_COMPLETED_DAYS).toBe(30);
    expect(defaults.RETENTION_DEAD_DAYS).toBe(90);
    expect(defaults.RETENTION_IDEMPOTENCY_HOURS).toBe(24);
    expect(defaults.RETENTION_BATCH_SIZE).toBe(100);
    expect(defaults.RETENTION_BATCH_PAUSE_MS).toBe(50);
    expect(defaults.RETENTION_INTERVAL_MS).toBe(3600000);

    const custom = parseEnv({
      ...base,
      RETENTION_ENABLED: 'false',
      RETENTION_COMPLETED_DAYS: '7',
      RETENTION_DEAD_DAYS: '14',
      RETENTION_IDEMPOTENCY_HOURS: '48',
      RETENTION_BATCH_SIZE: '25',
      RETENTION_BATCH_PAUSE_MS: '10',
      RETENTION_INTERVAL_MS: '60000',
    });
    expect(custom.RETENTION_ENABLED).toBe(false);
    expect(custom.RETENTION_COMPLETED_DAYS).toBe(7);
    expect(custom.RETENTION_DEAD_DAYS).toBe(14);
    expect(custom.RETENTION_IDEMPOTENCY_HOURS).toBe(48);
    expect(custom.RETENTION_BATCH_SIZE).toBe(25);
    expect(custom.RETENTION_BATCH_PAUSE_MS).toBe(10);
    expect(custom.RETENTION_INTERVAL_MS).toBe(60000);
  });
});
