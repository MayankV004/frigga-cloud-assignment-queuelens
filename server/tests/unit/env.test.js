import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const validBaseEnv = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0',
  JWT_SECRET: 'test-jwt-secret-that-is-at-least-32-chars',
};

describe('parseEnv', () => {
  it('parses valid environment defaults', () => {
    const parsed = parseEnv(validBaseEnv);

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(5000);
    expect(parsed.TRUST_PROXY).toBe(0);
    expect(parsed.RATE_LIMIT_ENABLED).toBe(true);
    expect(parsed.WORKER_CONCURRENCY).toBe(2);
    expect(parsed.JOB_LEASE_MS).toBe(15000);
    expect(parsed.JOB_HEARTBEAT_MS).toBe(5000);
    expect(parsed.LEASE_RECOVERY_INTERVAL_MS).toBe(5000);
    expect(parsed.LEASE_RECOVERY_BATCH_SIZE).toBe(20);
    expect(parsed.WORKER_SHUTDOWN_GRACE_MS).toBe(10000);
  });

  it('rejects missing or short JWT_SECRET', () => {
    expect(() =>
      parseEnv({ MONGODB_URI: validBaseEnv.MONGODB_URI })
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      parseEnv({ ...validBaseEnv, JWT_SECRET: 'too-short' })
    ).toThrow(/JWT_SECRET/);
  });

  it('rejects invalid numeric worker settings', () => {
    expect(() =>
      parseEnv({ ...validBaseEnv, WORKER_CONCURRENCY: '0' })
    ).toThrow(/WORKER_CONCURRENCY/);

    expect(() =>
      parseEnv({ ...validBaseEnv, WORKER_CONCURRENCY: 'abc' })
    ).toThrow(/WORKER_CONCURRENCY/);

    expect(() =>
      parseEnv({
        ...validBaseEnv,
        JOB_LEASE_MS: '5000',
        JOB_HEARTBEAT_MS: '5000',
      })
    ).toThrow(/JOB_HEARTBEAT_MS/);
  });
});
