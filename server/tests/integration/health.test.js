import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import {
  connectDatabase,
  disconnectDatabase,
  isDatabaseReady,
} from '../../src/config/database.js';
import { parseEnv } from '../../src/config/env.js';

const testUri =
  process.env.MONGODB_TEST_URI ||
  'mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0';

const testEnv = parseEnv({
  NODE_ENV: 'test',
  MONGODB_URI: testUri,
  MONGODB_TEST_URI: testUri,
  JWT_SECRET: 'test-jwt-secret-that-is-at-least-32-chars',
  RATE_LIMIT_ENABLED: 'false',
});

describe('Health endpoints', () => {
  afterAll(async () => {
    await disconnectDatabase();
  });

  it('GET /api/health/live returns 200', async () => {
    const app = createApp({ env: testEnv, isReady: async () => false });
    const res = await request(app).get('/api/health/live');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'alive' });
    expect(res.body.meta.requestId).toBeTruthy();
  });

  it('GET /api/health/ready returns 503 when database is disconnected', async () => {
    await disconnectDatabase();
    const app = createApp({ env: testEnv, isReady: isDatabaseReady });
    const res = await request(app).get('/api/health/ready');

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('NOT_READY');
  });

  it('GET /api/health/ready returns 200 when connected to rs0 replica set', async () => {
    await connectDatabase(testUri);
    const app = createApp({ env: testEnv, isReady: isDatabaseReady });
    const res = await request(app).get('/api/health/ready');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'ready' });
  });
});
