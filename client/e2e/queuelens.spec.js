import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const cleanupScript = path.join(repoRoot, 'server/scripts/cleanupE2eUser.js');
const retentionSeedScript = path.join(
  repoRoot,
  'server/scripts/seedE2eRetentionFixture.js'
);
const retentionCliScript = path.join(repoRoot, 'server/scripts/runRetention.js');
const e2eJwtSecret =
  process.env.E2E_JWT_SECRET || 'queuelens-e2e-jwt-secret-at-least-32-chars';

function createExpiredJwt(userId, authVersion = 0) {
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' })
  ).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      authVersion,
      iat: nowSec - 120,
      exp: nowSec - 60,
    })
  ).toString('base64url');
  const signingInput = `${header}.${payload}`;
  const signature = crypto
    .createHmac('sha256', e2eJwtSecret)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${signature}`;
}

async function registerFreshUser(page, prefix) {
  const uniqueId = `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  const email = `e2e-${uniqueId}@example.test`;
  const password = 'QueueLensE2E!234';

  await page.goto('/register');
  await page.locator('#register-name').fill(`E2E ${prefix}`);
  await page.locator('#register-email').fill(email);
  await page.locator('#register-password').fill(password);
  await page.locator('#register-confirm').fill(password);

  const [regResponse] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes('/api/auth/register') &&
        res.request().method() === 'POST'
    ),
    page.locator('button[type="submit"]').click(),
  ]);
  expect(regResponse.status()).toBe(201);
  const regJson = await regResponse.json();
  await expect(
    page.getByRole('heading', { name: 'Queue overview' })
  ).toBeVisible();

  return {
    email,
    password,
    userId: regJson.data.user.id,
  };
}

test.describe('QueueLens E2E suite (production build + API + worker)', () => {
  const createdEmails = [];

  test.afterEach(async () => {
    while (createdEmails.length > 0) {
      const email = createdEmails.pop();
      execFileSync('node', [cleanupScript, email], {
        cwd: repoRoot,
        stdio: 'inherit',
        env: {
          ...process.env,
          MONGODB_URI:
            process.env.MONGODB_E2E_URI ||
            'mongodb://127.0.0.1:27017/queuelens_e2e?replicaSet=rs0',
        },
      });
    }
  });

  test('Smoke-01: registers user, creates GENERATE_REPORT job, and observes worker completion & timeline', async ({
    page,
  }) => {
    const { email } = await registerFreshUser(page, 'smoke1');
    createdEmails.push(email);

    await page.getByRole('link', { name: 'Jobs' }).click();
    await expect(
      page.getByRole('heading', { name: 'Jobs', exact: true })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Create job' }).first().click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();

    await dialog.locator('#job-name').fill('E2E Weekly Report');
    await dialog.locator('#job-type').selectOption('GENERATE_REPORT');
    await dialog.locator('#payload-report-name').fill('Q4 E2E Summary');
    await dialog
      .getByRole('button', { name: /Advanced demo options/i })
      .click();
    await dialog.locator('#job-duration-ms').fill('50');

    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/jobs') && res.request().method() === 'POST'
      ),
      dialog.locator('button[type="submit"]').click(),
    ]);
    expect(createRes.status()).toBe(201);

    await expect(
      page.getByRole('heading', { name: 'E2E Weekly Report' })
    ).toBeVisible();
    await expect(
      page.locator('h1').locator('..').getByText('Completed', { exact: true })
    ).toBeVisible();
    await expect(page.getByText('JOB_CREATED')).toBeVisible();
    await expect(page.getByText('JOB_CLAIMED')).toBeVisible();
    await expect(page.getByText('JOB_COMPLETED')).toBeVisible();
    await expect(page.getByText('"simulated": true')).toBeVisible();
  });

  test('Smoke-02: exhausts failing job into DLQ, manually retries via native dialog, and completes Gen 1', async ({
    page,
  }) => {
    const { email } = await registerFreshUser(page, 'smoke2');
    createdEmails.push(email);

    await page.getByRole('link', { name: 'Jobs' }).click();
    await expect(
      page.getByRole('heading', { name: 'Jobs', exact: true })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Create job' }).first().click();

    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();

    await dialog.locator('#job-name').fill('Retryable DLQ Email');
    await dialog.locator('#job-type').selectOption('SEND_EMAIL');
    await dialog.locator('#payload-to').fill('dlq@example.test');
    await dialog.locator('#payload-subject').fill('Transient outbox failure');
    await dialog
      .locator('#payload-body-preview')
      .fill('E2E deterministic retry-to-DLQ verification.');
    await dialog.locator('#job-max-attempts').fill('2');
    await dialog.locator('#job-backoff').fill('150');
    await dialog
      .getByRole('button', { name: /Advanced demo options/i })
      .click();
    await dialog.locator('#job-duration-ms').fill('50');
    await dialog.locator('#job-fail-until').fill('5');

    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/jobs') && res.request().method() === 'POST'
      ),
      dialog.locator('button[type="submit"]').click(),
    ]);
    expect(createRes.status()).toBe(201);
    const createdJson = await createRes.json();
    const jobId = createdJson.data.job.id;

    await expect(
      page.locator('h1').locator('..').getByText('Dead', { exact: true })
    ).toBeVisible();
    await expect(page.getByText('JOB_MOVED_TO_DLQ')).toBeVisible();

    await page.getByRole('link', { name: 'Dead Letter Queue' }).click();
    await expect(
      page.getByRole('heading', { name: 'Dead Letter Queue' })
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Retryable DLQ Email' })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    const confirmDialog = page.locator('dialog[open]');
    await expect(
      confirmDialog.getByText('Retry this dead job?')
    ).toBeVisible();

    const [retryRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/jobs/${jobId}/retry`) &&
          res.request().method() === 'POST'
      ),
      confirmDialog.getByRole('button', { name: 'Retry job' }).click(),
    ]);
    expect(retryRes.status()).toBe(200);
    await expect(
      page.getByRole('link', { name: 'Retryable DLQ Email' })
    ).toHaveCount(0);

    await page.goto(`/jobs/${jobId}`);
    await expect(
      page.locator('h1').locator('..').getByText('Completed', { exact: true })
    ).toBeVisible();
    await expect(page.getByText('Gen 1', { exact: true })).toBeVisible();
    await expect(page.getByText('MANUAL_RETRY')).toBeVisible();
    await expect(page.getByText('JOB_MOVED_TO_DLQ')).toBeVisible();
  });

  test('enforces cookie logout and expired JWT rejection on protected routes', async ({
    page,
    context,
  }) => {
    const { email, password, userId } = await registerFreshUser(page, 'auth');
    createdEmails.push(email);

    await page.getByRole('link', { name: 'Jobs' }).click();
    await expect(
      page.getByRole('heading', { name: 'Jobs', exact: true })
    ).toBeVisible();

    await page.getByRole('button', { name: /Account menu/i }).click();
    const [logoutRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/auth/logout') &&
          res.request().method() === 'POST'
      ),
      page.getByRole('menuitem', { name: 'Sign out' }).click(),
    ]);
    expect(logoutRes.status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: 'Sign in to QueueLens' })
    ).toBeVisible();

    await page.goto('/jobs');
    await expect(
      page.getByRole('heading', { name: 'Sign in to QueueLens' })
    ).toBeVisible();
    const unauthMe = await page.request.get('/api/auth/me');
    expect(unauthMe.status()).toBe(401);

    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/auth/login') &&
          res.request().method() === 'POST'
      ),
      page.locator('button[type="submit"]').click(),
    ]);
    await expect(
      page.getByRole('heading', { name: 'Queue overview' })
    ).toBeVisible();

    const expiredJwt = createExpiredJwt(userId, 1);
    await context.addCookies([
      {
        name: 'ql_session',
        value: expiredJwt,
        url: page.url(),
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);

    await page.goto('/jobs');
    await expect(
      page.getByRole('heading', { name: 'Sign in to QueueLens' })
    ).toBeVisible();
  });

  test('manages native <dialog> focus and closes on Escape without submitting', async ({
    page,
  }) => {
    const { email } = await registerFreshUser(page, 'dialog');
    createdEmails.push(email);

    await page.getByRole('link', { name: 'Jobs' }).click();
    await expect(
      page.getByRole('heading', { name: 'Jobs', exact: true })
    ).toBeVisible();
    const createJobBtn = page.getByRole('button', { name: 'Create job' }).first();
    await createJobBtn.click();

    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    const focusInsideDialog = await dialog.evaluate((el) =>
      el.contains(document.activeElement)
    );
    expect(focusInsideDialog).toBe(true);

    await dialog.locator('#job-name').fill('Abandoned via Escape');
    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    await expect(createJobBtn).toBeFocused();
    await expect(page.getByText('Abandoned via Escape')).toHaveCount(0);
  });

  test('renders cleanly at 360 px mobile viewport without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const { email } = await registerFreshUser(page, 'mobile');
    createdEmails.push(email);

    for (const route of ['/', '/jobs', '/dead-letters']) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
    }

    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await expect(
      page.getByRole('link', { name: 'Jobs' }).last()
    ).toBeVisible();
  });

  test('removes aged terminal jobs via retention CLI while preserving queued jobs in UI', async ({
    page,
  }) => {
    const { email } = await registerFreshUser(page, 'retention');
    createdEmails.push(email);

    const e2eEnv = {
      ...process.env,
      MONGODB_URI:
        process.env.MONGODB_E2E_URI ||
        'mongodb://127.0.0.1:27017/queuelens_e2e?replicaSet=rs0',
      JWT_SECRET: e2eJwtSecret,
    };

    execFileSync('node', [retentionSeedScript, email], {
      cwd: repoRoot,
      stdio: 'inherit',
      env: e2eEnv,
    });

    await page.goto('/jobs');
    await expect(
      page.getByRole('button', { name: 'Aged Retention Report' }).first()
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Retained Queued Report' }).first()
    ).toBeVisible();

    execFileSync('node', [retentionCliScript], {
      cwd: repoRoot,
      stdio: 'inherit',
      env: e2eEnv,
    });

    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Retained Queued Report' }).first()
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Aged Retention Report' })
    ).toHaveCount(0);
  });

  test('persists dark and light theme across reload with data-theme set before hydration', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Prove index.html sets data-theme before any React bundle loads or hydrates.
    await page.route('**/assets/*.js', (route) => route.abort());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
    const preHydrationChildren = await page
      .locator('#root')
      .evaluate((el) => el.childElementCount);
    expect(preHydrationChildren).toBe(0);

    await page.unroute('**/assets/*.js');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('radio', { name: 'Light', exact: true }).click();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('disables running animations under reduced-motion emulation during core flow', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await expect(
      page.getByRole('heading', {
        name: 'Background jobs you can actually see.',
      })
    ).toBeVisible();
    await expect(page.getByText('Simulation')).toHaveCount(0);

    const landingAnimations = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((anim) => anim.playState === 'running').length
    );
    expect(landingAnimations).toBe(0);

    const { email } = await registerFreshUser(page, 'reduced');
    createdEmails.push(email);

    await page.getByRole('button', { name: 'Create job' }).first().click();
    const dialog = page.locator('dialog[open]');
    await dialog.locator('#job-name').fill('Reduced Motion Report');
    await dialog.locator('#job-type').selectOption('GENERATE_REPORT');
    await dialog.locator('#payload-report-name').fill('Static Check');
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/jobs') && res.request().method() === 'POST'
      ),
      dialog.locator('button[type="submit"]').click(),
    ]);
    await expect(
      page.getByRole('heading', { name: 'Reduced Motion Report' })
    ).toBeVisible();

    const detailAnimations = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((anim) => anim.playState === 'running').length
    );
    expect(detailAnimations).toBe(0);
  });

  test('verifies landing CTAs for unauthenticated and authenticated users plus 360px overflow across every route', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Get started/i }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Create account' })
    ).toBeVisible();

    await page.goto('/');
    await page.getByRole('link', { name: /Sign in/i }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Sign in to QueueLens' })
    ).toBeVisible();

    const authNav = page.getByRole('navigation', {
      name: 'Authentication mode',
    });
    const loginNavBox = await authNav.boundingBox();
    await authNav.getByRole('link', { name: 'Create account' }).click();
    await expect(
      page.getByRole('heading', { name: 'Create account' })
    ).toBeVisible();
    const registerNavBox = await authNav.boundingBox();
    expect(Math.abs(loginNavBox.y - registerNavBox.y)).toBeLessThanOrEqual(1);
    await authNav.getByRole('link', { name: 'Sign in' }).click();
    await expect(
      page.getByRole('heading', { name: 'Sign in to QueueLens' })
    ).toBeVisible();

    await page.setViewportSize({ width: 360, height: 800 });
    for (const publicRoute of ['/', '/login', '/register', '/missing-page-404']) {
      await page.goto(publicRoute);
      await expect(page.locator('main')).toBeVisible();
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth
      );
      expect(overflow, `Expected no 360px overflow on ${publicRoute}`).toBe(
        true
      );
    }

    const { email } = await registerFreshUser(page, 'cta360');
    createdEmails.push(email);

    // Create one job so we can verify /jobs/:jobId at 360px as well.
    await page.getByRole('button', { name: 'Create job' }).first().click();
    const dialog = page.locator('dialog[open]');
    await dialog.locator('#job-name').fill('Viewport Check Job');
    await dialog.locator('#job-type').selectOption('GENERATE_REPORT');
    await dialog.locator('#payload-report-name').fill('Mobile Check');
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/jobs') && res.request().method() === 'POST'
      ),
      dialog.locator('button[type="submit"]').click(),
    ]);
    const created = await createRes.json();
    const jobId = created.data.job.id;

    for (const authedRoute of [
      '/dashboard',
      '/jobs',
      `/jobs/${jobId}`,
      '/dead-letters',
    ]) {
      await page.goto(authedRoute);
      await expect(page.locator('main')).toBeVisible();
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth
      );
      expect(overflow, `Expected no 360px overflow on ${authedRoute}`).toBe(
        true
      );
    }

    // Authenticated user on / sees Open dashboard + Explore jobs CTAs.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByRole('link', { name: /Open dashboard/i }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Queue overview' })
    ).toBeVisible();

    await page.goto('/');
    await page.getByRole('link', { name: /Explore jobs/i }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Jobs', exact: true })
    ).toBeVisible();
  });

  test('supports keyboard-only navigation across ThemeToggle, AccountMenu, and mobile drawer', async ({
    page,
  }) => {
    const { email } = await registerFreshUser(page, 'kbd');
    createdEmails.push(email);

    const lightRadio = page.getByRole('radio', { name: 'Light', exact: true });
    const systemRadio = page.getByRole('radio', { name: /System/i });
    await systemRadio.focus();
    await page.keyboard.press('ArrowRight');
    await expect(lightRadio).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    const accountBtn = page.getByRole('button', { name: /Account menu/i });
    await accountBtn.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('menuitem', { name: 'Sign out' })
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(accountBtn).toBeFocused();
    await expect(
      page.getByRole('menuitem', { name: 'Sign out' })
    ).toHaveCount(0);

    await page.setViewportSize({ width: 360, height: 800 });
    const menuBtn = page.getByRole('button', { name: 'Open navigation menu' });
    await menuBtn.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('button', { name: 'Close navigation menu' })
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menuBtn).toBeFocused();
  });
});
