import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const rootEnvPath = path.resolve(import.meta.dirname, '../../../.env');
if (process.env.NODE_ENV !== 'test' && fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath, quiet: true });
}

const booleanFromEnv = (defaultValue) =>
  z
    .enum(['true', 'false'])
    .optional()
    .default(defaultValue ? 'true' : 'false')
    .transform((v) => v === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    APP_ORIGIN: z.url().default('http://localhost:5173'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT_ENABLED: booleanFromEnv(true),
    MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
    MONGODB_TEST_URI: z.string().trim().optional(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_TTL: z.string().trim().min(1).default('12h'),
    COOKIE_NAME: z.string().trim().min(1).default('ql_session'),
    COOKIE_SECURE: booleanFromEnv(false),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).default(2),
    JOB_POLL_INTERVAL_MS: z.coerce.number().int().min(50).default(1000),
    JOB_LEASE_MS: z.coerce.number().int().min(100).default(15000),
    JOB_HEARTBEAT_MS: z.coerce.number().int().min(50).default(5000),
    LEASE_RECOVERY_INTERVAL_MS: z.coerce.number().int().min(50).default(5000),
    LEASE_RECOVERY_BATCH_SIZE: z.coerce.number().int().min(1).default(20),
    JOB_HANDLER_TIMEOUT_MS: z.coerce.number().int().min(100).default(30000),
    WORKER_SHUTDOWN_GRACE_MS: z.coerce.number().int().min(100).default(10000),
    JOB_MAX_PAYLOAD_BYTES: z.coerce.number().int().min(1024).default(16384),
    RETENTION_ENABLED: booleanFromEnv(true),
    RETENTION_COMPLETED_DAYS: z.coerce.number().int().min(1).default(30),
    RETENTION_DEAD_DAYS: z.coerce.number().int().min(1).default(90),
    RETENTION_IDEMPOTENCY_HOURS: z.coerce.number().int().min(1).default(24),
    RETENTION_BATCH_SIZE: z.coerce.number().int().min(1).max(1000).default(100),
    RETENTION_BATCH_PAUSE_MS: z.coerce.number().int().min(0).max(5000).default(50),
    RETENTION_INTERVAL_MS: z.coerce.number().int().min(1000).default(3600000),
    METRICS_ENABLED: booleanFromEnv(false),
    METRICS_HOST: z.string().trim().min(1).default('127.0.0.1'),
    METRICS_PORT: z.coerce.number().int().min(0).max(65535).default(9101),
    METRICS_AUTH_TOKEN: z.string().trim().optional(),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .superRefine((data, ctx) => {
    if (data.JOB_HEARTBEAT_MS >= data.JOB_LEASE_MS) {
      ctx.addIssue({
        code: 'custom',
        path: ['JOB_HEARTBEAT_MS'],
        message: 'JOB_HEARTBEAT_MS must be less than JOB_LEASE_MS',
      });
    }
    if (
      data.METRICS_ENABLED &&
      (!data.METRICS_AUTH_TOKEN || data.METRICS_AUTH_TOKEN.length < 16)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['METRICS_AUTH_TOKEN'],
        message:
          'METRICS_AUTH_TOKEN must be at least 16 characters when METRICS_ENABLED=true',
      });
    }
  });

/**
 * Parse and validate runtime environment variables.
 * @param {Record<string, string | undefined>} rawEnv
 */
export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return result.data;
}

let cachedEnv = null;

/**
 * Return validated environment config (cached on first call).
 */
export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}
