# QueueLens Code Quality & Maintainability Review — Activity 5

**Date:** 2026-12-17
**Tool Used:** Antigravity (stored under `docs/code0-evidence/` per assignment structure)
**Branch:** `code0-audit`

---

## Review Dimensions & Findings

### 1. Duplicated Logic
- **Backend MongoDB Transaction Boilerplate (Refactored):** `mongoose.startSession()` + `try { await session.withTransaction(...); } finally { await session.endSession(); }` was duplicated across 7 call sites (`server/src/services/jobService.js` ×2, `claimNextJob.js`, `jobProcessor.js` ×2, `leaseRecovery.js`, `retentionService.js`).
  - *Action:* Extracted `runInTransaction(work)` into `server/src/utils/transaction.js` and updated all 7 sites.
- **Idempotency Lookup Duplication in `createJob` (Refactored):** `Job.findOne({ createdBy: userId, idempotencyKey }).select('+requestFingerprint').lean()` + `resolveIdempotentMatch` was duplicated before the transaction and inside the `11000` duplicate-key catch block in `server/src/services/jobService.js`.
  - *Action:* Extracted local helper `findExistingIdempotentMatch(userId, idempotencyKey, fingerprint)`.
- **Frontend `EMAIL_RE` Duplication (Refactored):** Identical email regexes were defined separately in `LoginPage.jsx`, `RegisterPage.jsx`, and `CreateJobDialog.jsx`.
  - *Action:* Extracted `isValidEmail` (and `parseStrictInteger`) into `client/src/lib/validators.js`.
- **Integration Test Helper Duplication (Observed, Kept Local):** `registerAndGetCookie` appears locally in both `server/tests/integration/jobsApi.test.js` and `retryAndDlq.test.js`. Kept local per test isolation best practices.

### 2. Unnecessary Database Queries & Hydration Overhead
- **`verifySessionToken` Document Hydration (`server/src/services/authService.js:118`):** Ran `User.findById(payload.sub)` on every authenticated API request without `.lean()`, hydrating a full Mongoose Document even though only `name`, `email`, `authVersion`, and `createdAt` are needed.
  - *Action:* Updated to `User.findById(payload.sub).select('name email authVersion createdAt').lean()`.
- **Intentional Multi-Query Patterns (Verified & Preserved):**
  - `registerUser` (`authService.js`) runs a lean `findOne` before `bcrypt.hash` so duplicate emails fail fast without wasting CPU on hashing; `catch (11000)` handles concurrent races.
  - `manualRetryJob` (`jobService.js`) runs `findOne` inside the transaction before `findOneAndUpdate` to distinguish `404 JOB_NOT_FOUND` from `409 JOB_NOT_RETRYABLE` and read `payload.failUntilAttempt`.
  - `leaseRecovery.js` queries candidate `_id`s first, then checks `status: 'active', lockedUntil <= now` inside each per-job transaction so `resolveFailureOutcome` receives accurate `attemptsMade`/`maxAttempts`/`backoffMs`.

### 3. Separation of Responsibilities
- Express routes, Zod validation middleware (`req.validated`), controllers, services, Mongoose models, and the separate worker process (`workerLoop` → `claimNextJob` / `jobProcessor` / `leaseRecovery` / `retentionService`) maintain clean single-responsibility boundaries.

### 4. Error Handling Consistency
- Backend centralizes HTTP error shaping in `server/src/middleware/errorHandler.js` (`AppError`, `ZodError`, `413 entity.too.large`, `500 INTERNAL_ERROR`) with `requestId` correlation.
- Frontend normalizes fetch/HTTP errors in `client/src/lib/apiClient.js` (`ApiClientError`).

### 5. Naming, Performance & Dead Code
- Naming is consistent across `server/src` and `client/src`.
- MongoDB queries use compound/partial indexes verified via `explain("executionStats")` (`IXSCAN` on job list and worker claim; `COUNT_SCAN` `totalDocsExamined: 0` on metrics `queue_depth`).
- `client/src/App.jsx` is a thin compatibility wrapper re-exporting `client/src/app/App.jsx` (used by `client/src/App.test.jsx`), not dead code.
- No unused handlers or orphaned modules were found.
