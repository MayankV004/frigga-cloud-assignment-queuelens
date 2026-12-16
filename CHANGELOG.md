# Changelog

All notable changes to QueueLens are documented in this file.

## [P7b] — Retention and Archiving (`L-004`)

### Added
- `server/src/services/retentionService.js`: bounded, transactional batched cleanup deleting expired `completed` jobs (`RETENTION_COMPLETED_DAYS=30` `[DEFAULT ASSUMED]`) and `dead` jobs (`RETENTION_DEAD_DAYS=90` `[DEFAULT ASSUMED]`) together with all matching `JobEvent`s, and expiring `idempotencyKey`/`requestFingerprint` after 24h (`RETENTION_IDEMPOTENCY_HOURS=24` `[DEFAULT ASSUMED]`) without deleting `queued`/`active` jobs.
- `Job.deadAt` schema/DTO field (set on `dead` transitions, cleared on manual retry) and three partial retention indexes (`status: 'completed'`, `status: 'dead'`, `idempotencyKey: { $type: 'string' }`) synced idempotently by `server/scripts/migrate.js`.
- Periodic `runRetentionPass` interval in `WorkerLoop` (`RETENTION_INTERVAL_MS=3600000` `[DEFAULT ASSUMED]`, stopped on `SIGTERM`) and standalone `server/scripts/runRetention.js` (`npm run retention` / `npm run retention -w server`).
- Unit (`server/tests/unit/retention.test.js`), integration (`server/tests/integration/retention.test.js`), and E2E retention tests (`client/e2e/queuelens.spec.js`, `server/scripts/seedE2eRetentionFixture.js`).
- Architecture explain-back note at `docs/explain/L-004-retention-archiving.md`.

### Changed
- Updated `.env.example`, `server/src/config/env.js`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/FOLDER_STRUCTURE.md`, and `docs/TESTING_AND_QA.md` for `L-004`.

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
