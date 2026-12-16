import { Counter, Registry } from 'prom-client';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import {
  ALLOWED_METRIC_LABELS,
  assertMetricLabelCompliance,
  bucketWorkerId,
  createWorkerMetrics,
} from '../../src/metrics/workerMetrics.js';

describe('workerMetrics label compliance and env config', () => {
  it('enforces strict label allowlist across all registered QueueLens metrics', async () => {
    const metrics = createWorkerMetrics({ workerId: 'host-a-12345' });
    await assertMetricLabelCompliance(metrics.registry);

    const allowed = new Set(ALLOWED_METRIC_LABELS);
    for (const item of metrics.registry.getMetricsAsArray()) {
      for (const label of item.labelNames) {
        expect(allowed.has(label)).toBe(true);
      }
    }
  });

  it('rejects disallowed or high-cardinality labels like jobId, userId, lockToken', async () => {
    for (const badLabel of ['jobId', 'userId', 'lockToken', 'tenant']) {
      const reg = new Registry();
      new Counter({
        name: `bad_metric_${badLabel.toLowerCase()}`,
        help: 'Disallowed label probe',
        labelNames: [badLabel],
        registers: [reg],
      });

      await expect(assertMetricLabelCompliance(reg)).rejects.toThrow(
        /disallowed label/i
      );
    }
  });

  it('buckets workerId deterministically into bounded bucket-0..7 labels', () => {
    const b1 = bucketWorkerId('streamliner-4001');
    const b2 = bucketWorkerId('streamliner-4001');
    expect(b1).toBe(b2);
    expect(b1).toMatch(/^bucket-[0-7]$/);
  });

  it('requires METRICS_AUTH_TOKEN >= 16 chars when METRICS_ENABLED=true', () => {
    const base = {
      MONGODB_URI: 'mongodb://127.0.0.1:27017/queuelens?replicaSet=rs0',
      JWT_SECRET: 'a-very-long-test-secret-of-at-least-32-chars',
    };

    expect(parseEnv(base).METRICS_ENABLED).toBe(false);
    expect(() =>
      parseEnv({ ...base, METRICS_ENABLED: 'true' })
    ).toThrow(/METRICS_AUTH_TOKEN/);
    expect(() =>
      parseEnv({
        ...base,
        METRICS_ENABLED: 'true',
        METRICS_AUTH_TOKEN: 'too-short',
      })
    ).toThrow(/METRICS_AUTH_TOKEN/);

    const valid = parseEnv({
      ...base,
      METRICS_ENABLED: 'true',
      METRICS_AUTH_TOKEN: 'metrics-secret-token-16plus',
    });
    expect(valid.METRICS_ENABLED).toBe(true);
    expect(valid.METRICS_PORT).toBe(9101);
  });
});
