import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { parseEnv } from '../../src/config/env.js';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
import { User } from '../../src/models/User.js';

export const DEFAULT_TEST_URI =
  'mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0';

export function getTestUri() {
  return process.env.MONGODB_TEST_URI || DEFAULT_TEST_URI;
}

export function createTestEnv(overrides = {}) {
  const uri = getTestUri();
  return parseEnv({
    NODE_ENV: 'test',
    APP_ORIGIN: 'http://localhost:5173',
    MONGODB_URI: uri,
    MONGODB_TEST_URI: uri,
    JWT_SECRET: 'test-jwt-secret-that-is-at-least-32-chars',
    RATE_LIMIT_ENABLED: 'false',
    ...overrides,
  });
}

export async function setupTestDatabase() {
  const uri = getTestUri();
  if (!uri.includes('test')) {
    throw new Error(`Refusing to run tests against non-test URI: ${uri}`);
  }
  await connectDatabase(uri);
}

export async function clearTestCollections() {
  await Promise.all([
    JobEvent.deleteMany({}),
    Job.deleteMany({}),
    User.deleteMany({}),
  ]);
}

export async function teardownTestDatabase() {
  await disconnectDatabase();
}
