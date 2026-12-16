import { describe, expect, it } from 'vitest';
import { computeJobRequestFingerprint } from '../../src/utils/requestFingerprint.js';

describe('requestFingerprint', () => {
  it('produces identical SHA-256 hashes regardless of object key order', () => {
    const hashA = computeJobRequestFingerprint({
      name: 'Send welcome',
      type: 'SEND_EMAIL',
      payload: { to: 'a@example.test', subject: 'Hi', bodyPreview: 'Body' },
      priority: 3,
      maxAttempts: 3,
      backoffMs: 2000,
      runAt: null,
    });

    const hashB = computeJobRequestFingerprint({
      backoffMs: 2000,
      maxAttempts: 3,
      priority: 3,
      payload: { bodyPreview: 'Body', subject: 'Hi', to: 'a@example.test' },
      type: 'SEND_EMAIL',
      name: 'Send welcome',
    });

    expect(hashA).toBe(hashB);
    expect(hashA).toMatch(/^[a-f0-9]{64}$/);
  });

  it('excludes defaulted runAt while detecting explicit runAt or payload mismatches', () => {
    const omittedRunAt = computeJobRequestFingerprint({
      name: 'Report',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Weekly' },
      priority: 3,
      maxAttempts: 3,
      backoffMs: 2000,
    });

    const explicitRunAt = computeJobRequestFingerprint({
      name: 'Report',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Weekly' },
      priority: 3,
      maxAttempts: 3,
      backoffMs: 2000,
      runAt: '2026-12-20T10:00:00.000Z',
    });

    const differentPayload = computeJobRequestFingerprint({
      name: 'Report',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Monthly' },
      priority: 3,
      maxAttempts: 3,
      backoffMs: 2000,
    });

    expect(omittedRunAt).not.toBe(explicitRunAt);
    expect(omittedRunAt).not.toBe(differentPayload);
  });
});
