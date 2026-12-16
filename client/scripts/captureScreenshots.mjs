import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.SCREENSHOT_BASE_URL || 'http://127.0.0.1:5056';
const DEMO_EMAIL = process.env.DEMO_USER_EMAIL || 'demo@example.test';
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'DemoPass!234';
const OUT_DIR = path.resolve(
  import.meta.dirname,
  '../../docs/ui/screenshots'
);

async function setTheme(page, theme) {
  await page.evaluate((t) => {
    window.localStorage.setItem('ql-theme', t);
  }, theme);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator(`html[data-theme="${theme}"]`).waitFor({ state: 'attached' });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  try {
    // 1. Public views: landing & login (unauthenticated context)
    const pubContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const pubPage = await pubContext.newPage();

    for (const [slug, route] of [
      ['landing', '/'],
      ['login', '/login'],
    ]) {
      for (const theme of ['light', 'dark']) {
        for (const width of [360, 1440]) {
          await pubPage.setViewportSize({ width, height: width === 360 ? 800 : 900 });
          await pubPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
          await setTheme(pubPage, theme);
          const overflow = await pubPage.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
          );
          if (!overflow) {
            throw new Error(`Horizontal overflow on ${slug} (${theme}, ${width}px)`);
          }
          const outFile = path.join(OUT_DIR, `${slug}-${theme}-${width}.png`);
          await pubPage.screenshot({ path: outFile });
          console.log(`Captured ${path.relative(process.cwd(), outFile)}`);
        }
      }
    }
    await pubContext.close();

    // 2. Authenticated views: dashboard, jobs, job-details, dlq
    const authContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await authContext.newPage();
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.locator('#login-email').fill(DEMO_EMAIL);
    await page.locator('#login-password').fill(DEMO_PASSWORD);
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/auth/login') && res.request().method() === 'POST'
      ),
      page.locator('button[type="submit"]').click(),
    ]);
    await page.getByRole('heading', { name: 'Queue overview' }).waitFor({ state: 'visible' });

    // Look up a seeded job ID via authenticated browser context
    const jobsRes = await page.evaluate(async () => {
      const r = await fetch('/api/jobs?limit=10&sort=createdAt_desc');
      return r.json();
    });
    const preferredJob =
      jobsRes?.data?.jobs?.find((j) => j.status === 'completed') ||
      jobsRes?.data?.jobs?.[0];
    const firstJobId = preferredJob?.id;
    if (!firstJobId) {
      throw new Error('No seeded jobs found for screenshot capture. Run seed:demo first.');
    }

    const authedPages = [
      ['dashboard', '/dashboard', 'Queue overview'],
      ['jobs', '/jobs', 'Jobs'],
      ['job-details', `/jobs/${firstJobId}`, null],
      ['dlq', '/dead-letters', 'Dead Letter Queue'],
    ];

    for (const [slug, route, heading] of authedPages) {
      for (const theme of ['light', 'dark']) {
        for (const width of [360, 1440]) {
          await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
          await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
          await setTheme(page, theme);
          if (heading) {
            await page
              .getByRole('heading', { name: heading, exact: slug === 'jobs' })
              .waitFor({ state: 'visible' });
          } else {
            await page.locator('main h1').waitFor({ state: 'visible' });
          }
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
          );
          if (!overflow) {
            throw new Error(`Horizontal overflow on ${slug} (${theme}, ${width}px)`);
          }
          const outFile = path.join(OUT_DIR, `${slug}-${theme}-${width}.png`);
          await page.screenshot({ path: outFile });
          console.log(`Captured ${path.relative(process.cwd(), outFile)}`);
        }
      }
    }

    // Extra responsive breakpoint check across 768 and 1024 on all views
    for (const [, route] of authedPages) {
      for (const width of [768, 1024]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
        );
        if (!overflow) {
          throw new Error(`Horizontal overflow on ${route} at ${width}px`);
        }
      }
    }
    console.log('Verified 360/768/1024/1440 responsive layouts with zero overflow.');
    await authContext.close();
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
