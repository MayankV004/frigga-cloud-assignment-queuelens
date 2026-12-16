# Changelog

All notable changes to QueueLens are documented in this file.

## [P7a] — Playwright E2E Suite (`L-011`)

### Added
- `@playwright/test` devDependency in `client/package.json` and root/client `test:e2e` scripts.
- `client/playwright.config.js` launching production `server` + `worker` (`NODE_ENV=production`, `PORT=5055` `[DEFAULT ASSUMED]`, `RATE_LIMIT_ENABLED=false`, `JOB_POLL_INTERVAL_MS=250` `[DEFAULT ASSUMED]`) over built `client/dist` against `queuelens_e2e` (`[DEFAULT ASSUMED]`), with `retries: 0` and failure-only traces/screenshots.
- `client/e2e/queuelens.spec.js` covering `Smoke-01` (register + `GENERATE_REPORT` completion), `Smoke-02` (failing `SEND_EMAIL` → DLQ → native `<dialog>` manual retry → `Gen 1` completion), cookie logout + expired JWT rejection, native `<dialog>` focus management & `Escape`-to-close, and `360 px` responsive layout checks.
- `server/scripts/cleanupE2eUser.js` deleting synthetic `e2e-*` test users, jobs, and events after each E2E test.
- Playwright Chromium install, E2E execution, and `if: failure()` artifact upload in `.github/workflows/ci.yml`.
- Architecture explain-back note at `docs/explain/L-011-playwright-e2e.md`.

### Changed
- Updated `eslint.config.js`, `.gitignore` (`playwright-report/`), `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/FOLDER_STRUCTURE.md`, and `docs/TESTING_AND_QA.md` to reflect active Playwright E2E verification.

## [P0–P6] — MVP Build, Testing & Local Packaging

- **P0:** Monorepo workspace layout, Docker `mongo:8` `rs0` replica set, Express 5 API + worker skeletons, ESLint 9, Vitest, GitHub Actions CI.
- **P1:** `User`, `Job`, `JobEvent` Mongoose schemas/indexes, `migrate.js`, cookie JWT + `authVersion` revocation, origin check, rate limiters, `413`/`429` JSON error envelopes.
- **P2–P3:** Allowlisted job handlers (`SEND_EMAIL`, `GENERATE_REPORT`, `RESIZE_IMAGE`), atomic transactional `claimNextJob`, heartbeats, independent `LeaseRecovery`, capped exponential backoff, DLQ manual retry (`failUntilAttempt` reset), per-user `requestFingerprint` idempotency (`200`/`409`), and graceful worker `SIGTERM` shutdown.
- **P4–P6:** React 19 UI with native `<dialog>`/`<select>`, `seedDemo.js`, `19` server unit / `16` client UI / `38` integration tests, `1,000`-job benchmark + `explain("executionStats")`, `README.md`, `docs/code0-development-log.md`, and `docs/assets/` walkthrough captures.
