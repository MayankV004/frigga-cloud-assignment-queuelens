# QueueLens Frontend Quality Review — Activity 4

**Date:** 2026-12-17
**Tool Used:** Antigravity (stored under `docs/code0-evidence/` per assignment structure)
**Branch:** `code0-audit`

---

## Components Inspected

- `client/src/features/jobs/CreateJobDialog.jsx` & `CreateJobDialog.test.jsx`
- `client/src/features/jobs/JobDetailsPage.jsx` & `JobDetailsPage.test.jsx`
- `client/src/features/jobs/JobsPage.jsx`, `DLQPage.jsx`, `RetryConfirmationDialog.jsx`
- `client/src/features/auth/LoginPage.jsx`, `RegisterPage.jsx`, `AuthProvider.jsx`
- `client/src/components/ui/ModalDialog.jsx`, `ConfirmDialog.jsx`, `FormField.jsx`, `Button.jsx`, `Input.jsx`, `Select.jsx`, `InlineAlert.jsx`, `ToastProvider.jsx`
- `client/src/components/layout/Sidebar.jsx`, `Topbar.jsx`
- `client/src/styles/index.css`, `client/src/styles/motion.css`, `client/src/styles/tokens.css`

---

## Findings & Improvements Implemented

### 1. Duplicate Submission Guard (`CreateJobDialog.jsx`)
- **Finding:** `handleSubmit` did not check `mutation.isPending` before calling `mutation.mutate(body)`. A rapid double-click or double form submission before React's next render could fire two concurrent `POST /api/jobs` calls.
- **Fix:** Added an immediate `if (mutation.isPending) return;` guard at the start of `handleSubmit`, complementing `loading={mutation.isPending}` and `ModalDialog` `busy={mutation.isPending}` (which also blocks Escape/`onCancel` and Close button clicks while in flight).

### 2. Blank Numeric Field Coercion Bug (`CreateJobDialog.jsx` + `client/src/lib/validators.js`)
- **Finding:** `Number(form.durationMs)` and `Number(form.failUntilAttempt)` silently coerced empty/whitespace inputs (`""`) to `0` (`Number("") === 0`), bypassing client validation because `0` is within `0..10000` and `0..5`.
- **Fix:** Extracted `parseStrictInteger(value, { min, max })` in `client/src/lib/validators.js` and applied it across `width`, `height`, `maxAttempts`, `backoffMs`, `durationMs`, and `failUntilAttempt`.

### 3. Stale Type-Specific Errors & 16 KiB Payload Error Placement (`CreateJobDialog.jsx`)
- **Finding:** Switching `job.type` left previous type-specific validation errors (e.g., `to`, `subject`, `bodyPreview`) in `fieldErrors`. Additionally, exceeding the `16384`-byte payload limit attached the error to `errors.name` even when `name` was valid.
- **Fix:** Cleared `TYPE_PAYLOAD_ERROR_KEYS` in `updateField` when `key === 'type'`, and surfaced payload size overflow via `serverError` (`InlineAlert tone="error"`).

### 4. API Error Details Visibility (`CreateJobDialog.jsx`)
- **Finding:** `mutation.onError` displayed `err.message` (`"Request validation failed."`) and ignored `err.details` returned by the Express Zod error envelope (`server/src/middleware/errorHandler.js:21-33`).
- **Fix:** Added `formatApiErrorMessage(err)` to append `err.details[].message` to `serverError`.

### 5. Accessibility, Keyboard Navigation & Responsive Overflow
- **Focus on validation error (`CreateJobDialog.jsx`):** Added `FIELD_ID_MAP` focus management so submitting invalid input moves focus to the first invalid control (matching `LoginPage.jsx` and `RegisterPage.jsx`) and expands Advanced options if an advanced field failed.
- **ARIA controls (`CreateJobDialog.jsx`):** Added `aria-controls={advancedPanelId}` and matching `id` on the Advanced demo options toggle and region.
- **Responsive modal height (`ModalDialog.jsx`):** Added `max-h-[90dvh] overflow-y-auto` to `<dialog>` so tall forms (`SEND_EMAIL` + expanded Advanced options) remain scrollable and never clip on `360px` mobile or short laptop viewports.
- **Tablist keyboard navigation (`JobDetailsPage.jsx`):** Added `id`, `aria-controls`, roving `tabIndex`, `role="tabpanel"` / `aria-labelledby`, and `ArrowLeft`/`ArrowRight` keyboard switching across `Overview`, `Payload`, and `Result / Error` tabs.

---

## React Testing Library Tests Added

- `client/src/features/jobs/CreateJobDialog.test.jsx` (expanded from 1 to 3 tests):
  - Native `<dialog>` `showModal`, Escape-to-close, focus-first-invalid-field on error, `runAt` UTC ISO conversion, and `GENERATE_REPORT` submission.
  - Clearing stale type errors on type switch, rejecting cleared numeric `durationMs`, `aria-expanded` toggle, and `RESIZE_IMAGE` submission.
  - Preventing duplicate `fetch` calls and locking Escape-to-close while pending, plus surfacing `400 VALIDATION_ERROR` `details` in `InlineAlert`.
- `client/src/features/jobs/JobDetailsPage.test.jsx`:
  - Added `ArrowRight` / `ArrowLeft` keyboard tab navigation assertions and `role="tabpanel"` verification.
