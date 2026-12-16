import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const repoRoot = path.resolve(import.meta.dirname, '..');
const e2ePort = Number(process.env.E2E_PORT || 5055);
const baseURL = process.env.PLAYWRIGHT_BASE_URL || `http://127.0.0.1:${e2ePort}`;
const e2eMongoUri =
  process.env.MONGODB_E2E_URI ||
  'mongodb://127.0.0.1:27017/queuelens_e2e?replicaSet=rs0';
const e2eJwtSecret =
  process.env.E2E_JWT_SECRET || 'queuelens-e2e-jwt-secret-at-least-32-chars';

process.env.MONGODB_E2E_URI = e2eMongoUri;
process.env.E2E_JWT_SECRET = e2eJwtSecret;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 15_000,
  },
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }]]
    : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command:
      'npx concurrently --kill-others -n api,worker "npm run start -w server" "npm run worker -w server"',
    cwd: repoRoot,
    url: `${baseURL}/api/health/ready`,
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(e2ePort),
      APP_ORIGIN: baseURL,
      COOKIE_SECURE: 'false',
      RATE_LIMIT_ENABLED: 'false',
      MONGODB_URI: e2eMongoUri,
      JWT_SECRET: e2eJwtSecret,
      JOB_POLL_INTERVAL_MS: '250',
      LOG_LEVEL: 'warn',
    },
  },
});
