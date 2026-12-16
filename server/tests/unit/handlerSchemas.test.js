import { describe, expect, it } from 'vitest';
import {
  assertWithinPayloadLimit,
  validateHandlerPayload,
} from '../../src/schemas/handlerSchemas.js';
import {
  createJobSchema,
  listJobsQuerySchema,
} from '../../src/schemas/jobSchemas.js';

describe('handlerSchemas and jobSchemas', () => {
  it('validates valid payloads for all three allowlisted handlers', () => {
    expect(
      validateHandlerPayload('SEND_EMAIL', {
        to: 'User@Example.Test',
        subject: 'Welcome',
        bodyPreview: 'Hello world',
        durationMs: 100,
        failUntilAttempt: 0,
      })
    ).toEqual({
      to: 'User@Example.Test',
      subject: 'Welcome',
      bodyPreview: 'Hello world',
      durationMs: 100,
      failUntilAttempt: 0,
    });

    expect(
      validateHandlerPayload('GENERATE_REPORT', {
        reportName: 'Weekly Summary',
      })
    ).toEqual({ reportName: 'Weekly Summary' });

    expect(
      validateHandlerPayload('RESIZE_IMAGE', {
        fileName: 'hero.png',
        width: 800,
        height: 600,
      })
    ).toEqual({ fileName: 'hero.png', width: 800, height: 600 });
  });

  it('rejects invalid fields, non-integer dimensions, unknown strict keys, and unsupported types', () => {
    expect(() =>
      validateHandlerPayload('SEND_EMAIL', {
        to: 'not-an-email',
        subject: 'Hi',
        bodyPreview: 'Body',
      })
    ).toThrow();

    expect(() =>
      validateHandlerPayload('RESIZE_IMAGE', {
        fileName: 'hero.png',
        width: 800.5,
        height: 600,
      })
    ).toThrow();

    expect(() =>
      validateHandlerPayload('GENERATE_REPORT', {
        reportName: 'Weekly',
        extraArbitraryCode: 'alert(1)',
      })
    ).toThrow();

    expect(() =>
      validateHandlerPayload('RUN_SHELL', { cmd: 'ls' })
    ).toThrow(/Unsupported job type/);
  });

  it('rejects payloads exceeding 16 KiB with 413 PAYLOAD_TOO_LARGE', () => {
    const oversized = { reportName: 'x', padding: 'a'.repeat(17000) };
    expect(() => assertWithinPayloadLimit(oversized, 16384)).toThrow(
      /16384-byte limit/
    );
  });

  it('validates createJobSchema defaults, past runAt, and 4-value sort allowlist', () => {
    const parsed = createJobSchema.parse({
      name: 'Past due job',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Audit' },
      runAt: '2020-01-01T00:00:00.000Z',
    });

    expect(parsed.priority).toBe(3);
    expect(parsed.maxAttempts).toBe(3);
    expect(parsed.backoffMs).toBe(2000);

    expect(listJobsQuerySchema.parse({}).sort).toBe('createdAt_desc');
    expect(listJobsQuerySchema.parse({ sort: 'priority_desc' }).sort).toBe(
      'priority_desc'
    );
    expect(
      listJobsQuerySchema.safeParse({ sort: 'random_field' }).success
    ).toBe(false);
  });
});
