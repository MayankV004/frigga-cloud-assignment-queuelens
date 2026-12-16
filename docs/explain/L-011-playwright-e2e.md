# Explain-Back Note: Playwright E2E Suite (`L-011`)

## 1. How It Works

Playwright runs from `client/playwright.config.js` with `workers: 1` and `retries: 0` against the compiled production frontend (`client/dist`) served by Express (`NODE_ENV=production`). On startup, Playwright's `webServer` launches both `npm run start -w server` and `npm run worker -w server` via `concurrently --kill-others` bound to an isolated HTTP port (`E2E_PORT=5055`) and database (`queuelens_e2e` on `rs0`), with `RATE_LIMIT_ENABLED=false` and `JOB_POLL_INTERVAL_MS=250`. Each test in `client/e2e/queuelens.spec.js` registers a synthetic `e2e-<uuid>@example.test` user, interacts with real React views and native `<dialog>` controls, waits on network responses or DOM status badges (zero fixed sleeps), and deletes its user/jobs/events via `server/scripts/cleanupE2eUser.js` in `afterEach`.

## 2. Why This Design Over Alternatives

- **Production build (`client/dist`) over Vite dev server:** Exercises the exact single-origin Express 5 `/{*splat}` static/SPA routing, Helmet CSP headers, and `Origin` checks that ship in production.
- **Per-test user isolation over shared seeded fixtures:** Allows tests to run in any order and repeat endlessly without mutating `demo@example.test` or leaking state between cases.
- **DOM/network waits & deterministic short backoffs (`150 ms`) over fixed `waitForTimeout`:** Prevents CI race flakes while keeping full worker-to-DLQ-to-retry execution under 8 seconds per scenario.
- **Node `node:crypto` expired HS256 JWT over `JWT_TTL=1s` sleep:** Proves real server-side JWT expiry rejection (`401` + redirect to `/login`) deterministically in milliseconds without slowing CI.

## 3. What Can Go Wrong

- **Stale `client/dist` locally:** Running `npm run test:e2e` without `npm run build` tests an older bundle; CI explicitly builds `client/dist` before running E2E.
- **Cleanup failure on test abort:** If a test process is hard-killed (`SIGKILL`) mid-run, synthetic `e2e-*` rows remain in `queuelens_e2e` (harmless because every test uses a fresh UUID user and `queuelens_e2e` is separate from dev `queuelens`).
- **Missing OS libraries for Chromium:** Linux CI runners require `npx playwright install --with-deps chromium`; omitting `--with-deps` causes shared-library launch failures.

## 4. Interview Q&A

**Q1: How do you test background worker completion and DLQ retries in E2E without brittle `sleep()` calls?**  
Wait for the real `POST /api/jobs` `201` response, then rely on Playwright's auto-retrying assertions on semantic UI state (`Completed` / `Dead` status badges and `JOB_COMPLETED` / `JOB_MOVED_TO_DLQ` timeline entries) while configuring fast deterministic test timings (`JOB_POLL_INTERVAL_MS=250`, `backoffMs=150`).

**Q2: How do you test JWT expiration in an automated browser test without waiting 12 hours or weakening production auth?**  
The test logs in normally to verify real session issuance, then constructs an expired HS256 JWT (`exp` in the past) signed with the test server's `E2E_JWT_SECRET`, injects it into the browser context's `HttpOnly` cookie, navigates to `/jobs`, and asserts the server returns `401` and redirects to `/login`.

**Q3: Why isolate E2E runs on port `5055` and database `queuelens_e2e`?**  
Because developers may already have `npm run dev` running on port `5000` with `demo@example.test` seeded in `queuelens`. Isolating port and DB avoids port-in-use errors and guarantees test cleanup never touches local development data.
