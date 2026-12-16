# QueueLens — UI Design Specification

**Version:** 1.0  
**Date:** 2026-12-15  
**Visual direction:** Dark developer-tool dashboard; restrained color; dense but readable data tables.

## 1. Design principles

1. **Status clarity:** A developer should understand the job state within two seconds. Status uses both text and color, never color alone.
2. **Operational density:** Show important metadata in tables, but keep row height, labels, and spacing readable.
3. **Explainability:** Job details show attempts, next run time, last error, result, and a chronological event timeline.
4. **Safe actions:** Retry is explicit, available only for dead jobs, and confirmed before submission.
5. **Predictable states:** Every async screen has loading, empty, error, and success feedback.
6. **Responsive by default:** The main desktop sidebar becomes a drawer on narrow screens; data tables become stacked cards or horizontally scrollable regions.
7. **Accessible interaction:** Keyboard navigation, visible focus, semantic labels, and WCAG 2.2 AA contrast are baseline requirements.

## 2. Information architecture and sitemap

```mermaid
flowchart TD
  Root[QueueLens]
  Root --> Public[Public routes]
  Public --> Login[/login/]
  Public --> Register[/register/]
  Root --> Protected[Authenticated routes]
  Protected --> Dashboard[/dashboard/]
  Protected --> Jobs[/jobs/]
  Jobs --> Create[Create Job dialog]
  Jobs --> Detail[/jobs/:jobId/]
  Protected --> DLQ[/dead-letters/]
```

`AccountMenu` is rendered inside `Topbar` for user info and sign-out; there is no separate `/account/` route or admin console in the MVP.

## 3. Primary user flows

### 3.1 Register and reach dashboard

```mermaid
flowchart TD
  A[Open /register] --> B[Enter name, email, password]
  B --> C{Client validation passes?}
  C -- No --> D[Show field errors]
  D --> B
  C -- Yes --> E[POST /api/auth/register]
  E --> F{API success?}
  F -- No --> G[Show safe error message]
  G --> B
  F -- Yes --> H[Session cookie set]
  H --> I[Redirect /dashboard]
```

### 3.2 Create and inspect a job

```mermaid
flowchart TD
  A[Jobs page] --> B[Click Create Job]
  B --> C[Choose type and enter payload]
  C --> D[Validate form]
  D --> E{Valid?}
  E -- No --> C
  E -- Yes --> F[POST /api/jobs]
  F --> G[Show queued confirmation]
  G --> H[Open Job Details]
  H --> I[Poll state and event history]
```

### 3.3 Inspect and retry a dead job

```mermaid
flowchart TD
  A[Open Dead Letter Queue] --> B[Select dead job]
  B --> C[Inspect last error and timeline]
  C --> D[Click Retry]
  D --> E[Confirmation dialog]
  E --> F{Confirm?}
  F -- No --> C
  F -- Yes --> G[POST /api/jobs/:jobId/retry]
  G --> H[New generation queued]
  H --> I[Return to Job Details]
```

## 4. Global application shell

### Layout

- Desktop: fixed/collapsible left navigation (240 px expanded, 72 px collapsed), top bar (64 px), content area with maximum width around 1440 px.
- Tablet: 220 px sidebar or drawer depending on available width; table columns reduced.
- Mobile: top bar with menu button; navigation drawer; content uses one-column cards; create form uses full-screen sheet/dialog.

### Components

- `AppShell`: authenticated page shell.
- `Sidebar`: QueueLens mark and links to Dashboard, Jobs, Dead Letter Queue.
- `Topbar`: page title, optional breadcrumb, account menu.
- `PageHeader`: title, supporting copy, primary action slot.
- `ToastProvider`: brief success/error feedback; not the only place persistent errors appear.
- `ConfirmDialog`: explicit confirmation for manual retry built with native `<dialog>`.

## 5. Screen specifications

### 5.1 Login page — `LoginPage`

**Purpose:** Authenticate existing users.

**Layout:** Centered card, QueueLens logo/name, email/password fields, submit button, link to Register.

**Components:** `AuthCard`, `FormField`, `PasswordInput`, `Button`, `InlineAlert`.

**States:**

- Empty: fields blank; button enabled only when client validation passes.
- Loading: button shows spinner and is disabled.
- Error: show generic “Email or password is incorrect.” for invalid credentials; show network error separately.
- Success: session cookie established; redirect to `/dashboard`.

**Validation:** Email required and valid; password required. Do not reveal which credential was wrong.

**Microcopy:** “Sign in to QueueLens”; “Email address”; “Password”; “Continue”; “New to QueueLens? Create an account”.

**ASCII wireframe:**

```text
+------------------------------------------------+
|                                                |
|                  QueueLens                     |
|           Background job control               |
|                                                |
|       +--------------------------------+       |
|       | Sign in                        |       |
|       | Email                          |       |
|       | [________________________]     |       |
|       | Password                       |       |
|       | [________________________]     |       |
|       | [          Continue         ]  |       |
|       | New here? Create an account    |       |
|       +--------------------------------+       |
|                                                |
+------------------------------------------------+
```

### 5.2 Register page — `RegisterPage`

**Purpose:** Create an individual account.

**Layout:** Same auth card as Login; fields Name, Email, Password, Confirm Password.

**States:** Empty, validation error, submitting, email-already-exists, success redirect.

**Validation:** Name 2–80 chars; normalized valid email; password 10–72 chars (`bcryptjs` 72-byte limit) and must include at least two of four character classes (lowercase, uppercase, digit, symbol); confirmation matches. Server validation is authoritative.

**Microcopy:** “Create your QueueLens account”; “Use 10–72 characters with at least two character classes.”

**ASCII wireframe:**

```text
+------------------------------------------+
|                QueueLens                 |
|            Create your account           |
| Name                                     |
| [____________________________________]   |
| Email                                    |
| [____________________________________]   |
| Password                                 |
| [____________________________________]   |
| Confirm password                         |
| [____________________________________]   |
| [             Create account          ]  |
| Already registered? Sign in              |
+------------------------------------------+
```

### 5.3 Dashboard — `DashboardPage`

**Purpose:** Show the user's current queue state at a glance.

**Layout:** Page header; four status cards (Queued, Active, Completed, Dead); compact success-rate metric summary derived from `GET /api/dashboard/stats`; recent jobs table; “Create job” CTA.

**Components:** `StatCard`, `StatusBadge`, `RecentJobsTable`, `PageHeader`, `Button`, `SkeletonCard`.

**Data:** `GET /api/dashboard/stats` and `GET /api/jobs?limit=5&sort=createdAt_desc`.

**Success rate display:** When `successRate` is a number, display `${successRate}%` (1 decimal place, e.g., `94.2%`) with subtitle `"Completed vs. dead jobs"`. When `successRate === null` (no completed or dead jobs yet), display `"—"` with helper text `"No completed or dead jobs yet"`—never render `0%`, `NaN%`, or `null%`.

**States:**

- Loading: four skeleton stat cards and table skeleton.
- Empty: “No jobs yet” explanation and Create Job action.
- Error: inline alert with Retry button; keep last successful data if TanStack Query has it.
- Success: refresh stats every 5 seconds while page visible.

**Interactions:** Click a status card to navigate to Jobs with that status filter; click a recent row to open details; create job opens dialog.

**Copy:** “Queue overview”; “Queued”; “Active”; “Completed”; “Dead”; “No jobs yet — create a job to see its lifecycle.”

**ASCII wireframe:**

```text
+--------------------------------------------------------------------------------+
| QueueLens      Dashboard                                            Mayank v   |
|--------------------------------------------------------------------------------|
| Queue overview                                      [ + Create job ]           |
|                                                                                |
| +-------------+ +-------------+ +-------------+ +-------------+               |
| | QUEUED      | | ACTIVE      | | COMPLETED   | | DEAD        |               |
| |     12      | |      2      | |     84      | |      3      |               |
| +-------------+ +-------------+ +-------------+ +-------------+               |
| Success rate: 96.6% (Completed vs. dead jobs; "—" when no terminal jobs)       |
|                                                                                |
| Recent jobs                                                     View all ->    |
| Name             Type             Status       Attempts       Created          |
| Weekly report    GENERATE_REPORT  Completed    1/3            2 min ago        |
| Welcome email    SEND_EMAIL       Active       1/3            3 min ago        |
| Resize image     RESIZE_IMAGE     Dead         3/3            5 min ago        |
+--------------------------------------------------------------------------------+
```

### 5.4 Jobs page — `JobsPage`

**Purpose:** Filter, paginate, and open the user's jobs.

**Layout:** Page header + Create Job button; filter toolbar; desktop data table; mobile job cards; pagination controls.

**Components:** `JobFilters`, `JobTable`, `JobCard`, `JobStatusBadge`, `JobTypeBadge`, `PriorityBadge`, `Pagination`, `CreateJobDialog`.

**Columns:** Name, Type, Status, Priority, Attempts (`attemptsMade/maxAttempts`), Created, Run At. On narrow widths, omit less important columns from the visible card but keep them on the details screen.

**Filters:** Status, type, priority. (Global or server-side text search is Post-MVP / Out of Scope.)

**States:** Loading skeleton; empty dataset CTA; no-results state with Clear filters; API error with Retry; success table/cards.

**Interactions:** Filter changes update query parameters; page changes update `page`; clicking a row navigates to details; Create Job opens the native `<dialog>`.

**Validation:** Page >=1; limit 1–100; enum filters and allowlisted `sort` (`createdAt_desc`, `createdAt_asc`, `priority_desc`, `runAt_asc`) only.

**ASCII wireframe:**

```text
+--------------------------------------------------------------------------------+
| Jobs                                                     [ + Create job ]      |
| Track and inspect background work                                               |
| [Status: All v] [Type: All v] [Priority: All v] [Clear filters]                |
|--------------------------------------------------------------------------------|
| Name              Type             Status       Priority  Attempts  Created    |
| Weekly report     GENERATE_REPORT  Completed    Normal    1/3       12:03      |
| Welcome email     SEND_EMAIL       Active       High      1/3       12:01      |
| Hero image        RESIZE_IMAGE     Dead         Low       3/3       11:55      |
|--------------------------------------------------------------------------------|
| Showing 1–10 of 42                                      < Prev  1  2  Next >   |
+--------------------------------------------------------------------------------+
```

### 5.5 Create job dialog — `CreateJobDialog`

**Purpose:** Submit a validated job without exposing arbitrary execution.

**Fields:** Job name; job type select (native `<select>`); type-specific payload fields; priority select (1–5, native `<select>`); run-at date/time (optional; defaults now); max attempts (1–5); base retry delay (100–60,000 ms); optional idempotency key; demo failure controls in an “Advanced demo options” disclosure.

**Components:** Native `<dialog>` (opened with `showModal()`, closed with `close()`; focus moves inside on open, returns to the trigger button on close, and `Escape` closes the dialog cleanly unless a submission is in-flight), `FormField`, native `<select>`, `DateTimeField`, `NumberInput`, `DemoFailureOptions`, `Button`.

**States:** Initial; schema errors inline; submitting disabled; duplicate idempotency replay info (or `409 IDEMPOTENCY_CONFLICT` inline error if key reused with differing fields); success closes dialog and navigates to created job; API/network error stays open with preserved input.

**Validation:** Match handler schemas in `ARCHITECTURE.md`; enforce 16 KiB serialized payload; `DateTimeField` validates the local `<input type="datetime-local">` value and explicitly converts it to an ISO-8601 UTC string via `new Date(value).toISOString()` before submission; priority 1–5; max attempts 1–5; retry delay 100–60,000.

**Copy:** “Create a background job”; “This demo simulates work; it does not send real email or upload files.”; “Create job”.

**ASCII wireframe:**

```text
+----------------------------------------------------------+
| Create a background job                              [x] |
| Job name                                                  |
| [_______________________________________________]        |
| Job type                                                  |
| [ SEND_EMAIL                                      v ]     |
| Recipient                                                 |
| [_______________________________________________]        |
| Subject                                                   |
| [_______________________________________________]        |
| Priority [Normal v]     Maximum attempts [3]               |
| Run at [Now / date-time]                                   |
| > Advanced demo options                                    |
| This simulates work; no real email is sent.                |
|                         [Cancel] [ Create job ]            |
+----------------------------------------------------------+
```

### 5.6 Job details page — `JobDetailsPage`

**Purpose:** Explain one job's current state and lifecycle.

**Layout:** Breadcrumb; title and status badge; metadata summary; payload/result/error tabs or panels; event timeline; available actions. Retry button appears only for `dead` jobs.

**Components:** `JobSummary`, `JobStatusBadge`, `AttemptsIndicator`, `PayloadViewer`, `ResultViewer`, `ErrorPanel`, `EventTimeline`, `RetryConfirmationDialog`.

**States:** Loading skeleton; not found; error; queued/active (poll every 3 seconds); completed result; dead error and Retry CTA.

**Interactions:** Copy job ID; retry dead job with confirmation (empty-body `POST /api/jobs/:jobId/retry`, which automatically resets `payload.failUntilAttempt` to `0` so demo dead jobs can succeed when retried); refresh event history; JSON payload/result displayed read-only with wrapping and size bounds.

**Security:** Render strings as text, never as HTML. Do not expose `lockToken`, `requestFingerprint`, raw session data, or secret payload fields.

**Copy:** “Execution history”; “Attempt 2 of 3”; “Last error”; “Retry this job”; “This job is currently processing.”

**ASCII wireframe:**

```text
+--------------------------------------------------------------------------------+
| Jobs / Job details                                      [ Retry job ]          |
| Generate weekly report                      [ DEAD ]                           |
| Job ID: 674...                         Type: GENERATE_REPORT                     |
|--------------------------------------------------------------------------------|
| Attempts       3 / 3       Priority      Normal       Generation       0        |
| Created        12:03       Started       12:03        Completed        —        |
|--------------------------------------------------------------------------------|
| [ Overview ] [ Payload ] [ Result / Error ]                                     |
| Last error: Simulated report service failure                                    |
|--------------------------------------------------------------------------------|
| Execution timeline                                                              |
| 12:03  JOB_CREATED             Job submitted                                    |
| 12:03  JOB_CLAIMED             Worker worker-1 claimed attempt 1                 |
| 12:03  JOB_FAILED              Simulated failure                                |
| 12:04  RETRY_SCHEDULED         Retry scheduled                                  |
| 12:05  JOB_MOVED_TO_DLQ        Maximum attempts reached                         |
+--------------------------------------------------------------------------------+
```

### 5.7 Dead Letter Queue page — `DLQPage`

**Purpose:** Focus on jobs that exhausted automatic attempts.

**Data:** `GET /api/jobs?status=dead`.

**Layout:** Header with explanatory text; dead-job count; table/cards; link to details. Do not add a separate collection.

**Components:** `DeadJobTable`, `JobStatusBadge`, `ErrorSummary`, `RetryButton`, `RetryConfirmationDialog`.

**States:** Loading; empty “No dead jobs” state; error; list populated.

**Interactions:** Open details; retry from details only or inline with confirmation; after successful retry, remove it from the dead list and show it as queued.

**Copy:** “Dead Letter Queue”; “Jobs here exhausted their automatic attempts. Inspect the event history before retrying.”

**ASCII wireframe:**

```text
+--------------------------------------------------------------------------------+
| Dead Letter Queue                                                              |
| Jobs that exhausted automatic retries                                          |
|--------------------------------------------------------------------------------|
| Name               Type             Attempts   Last error             Created  |
| Weekly report      GENERATE_REPORT  3 / 3      Report handler failed   12:05    |
| Resize banner      RESIZE_IMAGE     3 / 3      Invalid dimensions     11:58    |
|--------------------------------------------------------------------------------|
| Select a job to inspect its full event history.                                 |
+--------------------------------------------------------------------------------+
```

### 5.8 Account menu — `AccountMenu`

Show signed-in user's name/email and a Sign out action inside `Topbar`. No profile editing, `/account/` route, or organisation management in the MVP. Sign out calls `POST /api/auth/logout`, clears cached user-specific queries and redirects to `/login`.

## 6. Design system

### 6.1 Color tokens

Dark mode is the MVP default. Ratios below are calculated for the specified foreground/background pairs using the WCAG relative-luminance formula. They are design-token pair checks, not a substitute for testing every component state.

| Token | Hex | Usage |
|---|---|---|
| `--bg` | `#0B1020` | App background |
| `--surface` | `#111827` | Sidebar, cards, dialogs |
| `--surface-raised` | `#172033` | Hover/elevated panels |
| `--border` | `#293449` | Dividers and outlines |
| `--text` | `#F8FAFC` | Primary text |
| `--text-muted` | `#A7B4CA` | Secondary text |
| `--primary` | `#3158D4` | Primary button background |
| `--primary-text` | `#FFFFFF` | Text on primary button |
| `--success` | `#34D399` | Success/status accent |
| `--warning` | `#FBBF24` | Warning/status accent |
| `--danger` | `#FB7185` | Error/status accent |
| `--focus` | `#8FAEFF` | Keyboard focus ring |

| Foreground / background pair | Contrast ratio | Use |
|---|---:|---|
| `#F8FAFC` on `#0B1020` | 18.10:1 | Primary dark text; passes AA/AAA for normal text. |
| `#A7B4CA` on `#0B1020` | 9.04:1 | Muted dark text; passes AAA for normal text. |
| `#FFFFFF` on `#3158D4` | 6.04:1 | Primary button label; passes AA. |
| `#34D399` on `#111827` | 9.23:1 | Success text/accent on surface. |
| `#FBBF24` on `#111827` | 10.63:1 | Warning text/accent on surface. |
| `#FB7185` on `#111827` | 6.59:1 | Danger text/accent on surface. |

Never use the status accent as a low-opacity text color over an unknown background. Use status badge foreground/background token pairs and verify contrast after implementation.

### 6.2 Typography

Use system UI stack or Inter if bundled/available; do not depend on a remote font service for the demo.

| Token | Size / line height | Usage |
|---|---|---|
| `text-xs` | 12 / 16 px | Table metadata and helper text (not essential instructions). |
| `text-sm` | 14 / 20 px | Labels, table cells, secondary controls. |
| `text-base` | 16 / 24 px | Body text and form values. |
| `text-lg` | 18 / 28 px | Section titles. |
| `text-xl` | 20 / 28 px | Page title on compact screens. |
| `text-2xl` | 24 / 32 px | Desktop page title. |
| `text-3xl` | 30 / 36 px | Optional metric emphasis only. |

### 6.3 Spacing, radius, and shadows

- Spacing base: 4 px; scale `4, 8, 12, 16, 20, 24, 32, 40, 48`.
- Control heights: 40 px default, 36 px compact, 44 px comfortable.
- Radius: 6 px small controls, 10 px cards, 14 px dialogs, 999 px status pills.
- Shadow: use a subtle shadow only for popovers/dialogs; distinguish cards primarily by surface/border rather than heavy elevation.
- Tables: row height 52–56 px desktop; minimum touch target 44 x 44 px for icon-only controls.

### 6.4 Icons and motion

Use Lucide icons consistently. Always pair icon-only controls with accessible labels/tooltips. Motion is functional only: 120–180 ms hover/focus transitions; respect `prefers-reduced-motion`; no animated counters or decorative looping effects.

## 7. Component library contract

| Component | Important props | Variants / behaviour |
|---|---|---|
| `AppShell` | `children` | Authenticated layout; responsive sidebar. |
| `Sidebar` | `activePath`, `onNavigate`, `mobileOpen`, `onClose` | Expanded/collapsed/drawer. |
| `Topbar` | `title`, `user`, `onSignOut`, `onMenuClick` | Desktop/mobile. |
| `PageHeader` | `title`, `description`, `actions` | One primary action maximum. |
| `Button` | `variant`, `size`, `loading`, `disabled`, `type`, `onClick` | `primary`, `secondary`, `ghost`, `danger`; `sm`, `md`, `lg`. |
| `FormField` | `label`, `htmlFor`, `error`, `hint`, `required` | Always associates label with input. |
| `StatusBadge` | `status` | queued, active, completed, dead; text always present. |
| `TypeBadge` | `type` | SEND_EMAIL, GENERATE_REPORT, RESIZE_IMAGE. |
| `PriorityBadge` | `priority` | 1 Low through 5 Critical; text and number. |
| `StatCard` | `label`, `value`, `trend?`, `status?`, `href?` | Neutral metric card; clickable only with link. |
| `JobFilters` | `filters`, `onChange`, `onClear` | Controlled filters with URL synchronization using native `<select>`. |
| `JobTable` | `jobs`, `loading`, `onSelect`, `sort` | Desktop table; mobile card fallback. |
| `JobCard` | `job`, `onSelect` | Compact mobile summary. |
| `CreateJobDialog` | `open`, `onOpenChange`, `onCreated` | Native `<dialog>` (`showModal()`), focus management, Escape-to-close, mobile full-height sheet styling. |
| `PayloadViewer` | `payload`, `redactedKeys` | Read-only formatted JSON; never renders HTML. |
| `ResultViewer` | `result`, `error` | Success/error panel; bounded JSON. |
| `EventTimeline` | `events`, `loading` | Chronological vertical timeline. |
| `AttemptsIndicator` | `attemptsMade`, `maxAttempts`, `generation` | Text plus progress indicator. |
| `ConfirmDialog` | `title`, `description`, `confirmLabel`, `onConfirm`, `loading` | Native `<dialog>` (`showModal()`), focus management, Escape-to-close; confirms manual retry. |
| `EmptyState` | `title`, `description`, `action?` | Helpful no-data message. |
| `ErrorState` | `title`, `message`, `onRetry?` | Persistent error with retry where safe. |
| `Skeleton` | `variant`, `count` | Loading placeholders; aria-hidden. |
| `Toast` | `type`, `message` | Short feedback; non-critical and dismissible. |

## 8. Responsive breakpoints

| Breakpoint | Width | Behaviour |
|---|---:|---|
| Mobile | `< 640 px` | Drawer navigation; one-column stats; job cards or contained horizontal table scroll; dialog becomes sheet; form controls full width. |
| Tablet | `640–1023 px` | Collapsed or compact sidebar; two-column stats; table hides Created/Run At columns. |
| Desktop | `1024–1279 px` | Full sidebar; four-column stats if room; standard table. |
| Wide | `>= 1280 px` | Full shell with content max width about 1440 px; detail page may use two columns. |

Never make a page wider than the viewport because of a JSON payload or error message; wrap long strings and provide a scrollable code panel.

## 9. Accessibility checklist — WCAG 2.2 AA target

- [ ] All functionality is reachable by keyboard alone.
- [ ] Focus order follows visual/reading order.
- [ ] Focus indicator is visible and not covered by sticky UI.
- [ ] Every input has a visible label and programmatic association.
- [ ] Errors are associated with fields and summarized when useful.
- [ ] Native `<dialog>` elements open via `showModal()`, have a labelled title (`aria-labelledby`), close with Escape when safe (blocked only while submitting), and return focus to the trigger element on close.
- [ ] Status is conveyed by text plus color/icon, not color alone.
- [ ] Normal text contrast is at least 4.5:1; large text at least 3:1; meaningful UI boundaries/focus indicators target 3:1.
- [ ] Touch targets are at least 24 x 24 CSS px with spacing; primary actions target 44 x 44 px.
- [ ] Tables use semantic headers and an accessible caption or labelled region.
- [ ] Loading indicators have accessible status text; errors are announced using an appropriate live region.
- [ ] JSON viewers do not trap keyboard focus.
- [ ] Reduced-motion preference is respected.
- [ ] Browser zoom to 200% does not hide primary workflow controls.
- [ ] Automated axe checks are supplemented by manual keyboard review.

## 10. Dark mode rules

- Dark mode is the MVP default; do not add a theme toggle unless core workflows are complete.
- Use the tokens in section 6.1; avoid pure black backgrounds.
- Avoid low-contrast muted text; use `--text-muted` for secondary information.
- Use subtle borders to separate regions rather than many shadows.
- Status badge background must be distinct from surface and must pass text contrast checks.
- Charts must use labelled axes/tooltips and more than color alone to distinguish series.

## 11. Microcopy rules

- Use direct, neutral, action-oriented language.
- Say “Queued”, “Active”, “Completed”, and “Dead” consistently; do not alternate with “Pending”, “Running”, or “Failed” in status labels.
- Use “Retry” only for a dead job; explain that retry starts a new generation.
- Label demo handlers as simulated. Never imply that an email was sent or an image file was changed.
- Use “Could not load jobs. Try again.” instead of exposing raw server errors.
- Never show stack traces or raw MongoDB errors in the UI.

## 12. Post-MVP / Out of Scope

- Global job search in `Topbar` and server-side text search on `JobsPage`.
- Dedicated `/account/` profile management route.
- Recharts visualizations beyond the four status-count `StatCard`s.
- Radix UI / `shadcn` component library migration (MVP uses native `<dialog>` and `<select>`).
