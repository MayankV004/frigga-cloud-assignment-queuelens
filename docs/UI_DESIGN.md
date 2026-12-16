# QueueLens — UI Design Specification

**Version:** 2.0 (UI-1 Foundation active; UI-2..UI-4 scheduled)  
**Date:** 2026-12-16  
**Visual direction:** Calm, dense operations console in both Light and Dark themes (`system` default); 1px hairline separators, restrained cobalt accent, semantic status tokens, and purposeful motion.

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
  Public --> Landing["/ (Landing — lazy-loaded)"]
  Public --> Login["/login"]
  Public --> Register["/register"]
  Public --> NotFound["* (404 NotFoundPage)"]
  Root --> Protected[Authenticated routes]
  Protected --> Dashboard["/dashboard"]
  Protected --> Jobs["/jobs"]
  Jobs --> Create[Create Job dialog]
  Jobs --> Detail["/jobs/:jobId"]
  Protected --> DLQ["/dead-letters"]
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

- Desktop (`>= 1024 px`): fixed left navigation (`240 px` expanded, `68 px` collapsed icon rail, preference persisted in `ql-sidebar-collapsed`), sticky top bar (`56 px`), content centered around `1280 px` max width with `24 px` / `32 px` padding.
- Tablet (`640–1023 px`): off-canvas navigation drawer; table columns reduced.
- Mobile (`< 640 px`): top bar with menu button opening focus-managed drawer (backdrop scrim + `Escape` close + focus restoration); content uses one-column cards; native `<dialog>` forms render cleanly above `360 px`.

### Components

- `AppShell`: authenticated layout with skip link and lightweight `LazyMotion` route transition (`opacity` + `6px` `y`, `160 ms`).
- `Sidebar`: QueueLens mark, Primary links (`Dashboard`, `Jobs`, `Dead Letter Queue`), collapse toggle on desktop, and `"Simulated worker mode"` status pill in the footer.
- `Topbar`: mobile menu trigger, active page title, 3-state `ThemeToggle`, and `AccountMenu` disclosure (`aria-expanded`, `Escape` and outside-click close, name/email + `Sign out`).
- `PageHeader`: title, supporting copy, primary action slot.
- `ToastProvider`: brief success/error feedback; not the only place persistent errors appear.
- `ConfirmDialog` & `ModalDialog`: native `<dialog>` top-layer dialogs animated with `@starting-style` + `transition-behavior: allow-discrete` + `overlay`.

## 5. Screen specifications

### 5.0 Public landing page — `LandingPage` (`/`)

**Purpose:** Explain QueueLens's real MongoDB-backed queue mechanics honestly before sign-in, while letting already-authenticated visitors jump straight to `/dashboard`.

**Layout:** Lazy-loaded route scoped to the `.ql-landing-paper` warm paper palette (`#FAF8F4` light / `#181715` warm dark charcoal) with a borderless floating header (`ThemeToggle compact`, `#how-it-works`, `#features`, `GitHub` link from `SITE_CONFIG`, `Sign in` / `Get started` or `Open dashboard` when authenticated); centered Newsreader serif Hero (`"Background jobs you can actually see."`) without simulation widgets or internal stack traces; borderless tonal `How it works` prose + `Lifecycle states at a glance`; open 2-column `Capabilities` grid; final centered CTA; minimal borderless `<footer>`.

### 5.1 Login page — `LoginPage`

**Purpose:** Authenticate existing users.

**Layout:** `AuthLayout` stays mounted across `/login` and `/register` so its sliding `Sign in | Create account` pill thumb (`transform: translateX`) and directional `m.div` form transition animate smoothly while honoring `useReducedMotion()`. Inherits `.ql-landing-paper` and `Newsreader Variable` serif headings in a 50/50 split on `>= 1024 px` (grid-washed left brand column with stacked 3-line display headline + transparent right form canvas with `Back to home` pill, gliding `ThemeToggle compact`, `variant="underline"` icon inputs, and `rounded-full` primary CTA) and centered borderless form under `1024 px`.

**Components:** `AuthLayout`, `FormField`, `Input`, `Button`, `InlineAlert`, `QueueLensMark`.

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

**Layout:** Same 50/50 warm-paper `AuthLayout` split shell, `Sign in | Create account` pill switcher, transparent underline icon inputs, and `rounded-full` CTA as Login; fields Name, Email, Password, Confirm Password, show/hide toggle, and `aria-live` error alert.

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

**Success rate display:** When `successRate` is a number, display `${successRate}%` (1 decimal place, e.g., `94.2%`), a proportional completed vs. dead progress bar, and `${completed} completed · ${dead} dead`. When `successRate === null` (no completed or dead jobs yet), display `"No finished jobs yet"` (em-dash-free) with helper text `"Waiting for completed or dead runs"`—never render `0%`, `NaN%`, or `null%`.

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

**Layout:** Page header + Create Job button + `RefetchIndicator`; filter toolbar (Status segmented control `All`/`Queued`/`Active`/`Completed`/`Dead` + styled native `<Select>` for Type, Priority, Sort); sticky-header desktop data table (`~44 px` rows, relative timestamps with absolute time in `title`); stacked `< 640 px` `JobCard` list; pagination footer panel.

**Components:** `JobFilters`, `JobTable`, `JobCard`, `JobStatusBadge`, `JobTypeBadge`, `PriorityBadge`, `RelativeTime`, `RefetchIndicator`, `CreateJobDialog`.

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

**Layout:** Breadcrumb; title and status badge; monospace ID badge with Copy action; `RefetchIndicator`; 4-column summary panel (`AttemptsIndicator`, relative/absolute Created/Started/Completed); payload/result/error tabs with Copy JSON buttons; vertical `EventTimeline` (`<AnimatePresence initial={false}>`); Retry button for `dead` jobs.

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

**Layout:** Header with dead-job count pill + `RefetchIndicator`; danger-tinted policy strip (`Panel tone="danger"`); sticky-header desktop table matching `JobsPage` (`Inspect` + `Retry` buttons) with stacked cards `< 640 px`; link to details. Do not add a separate collection.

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

### 6.1 Color tokens (`client/src/styles/tokens.css`)

All components consume semantic CSS variables rather than hard-coded hex values. Light and Dark schemes are designed separately (never CSS-inverted) and verified against WCAG 2.2 AA (`>= 4.5:1` text/background, `>= 3.0:1` UI borders and focus rings).

| Semantic token | Light value | Dark value | Usage |
|---|---|---|---|
| `--bg` | `#f8f9fb` | `#0b0d10` | App shell / chrome background |
| `--surface` | `#ffffff` | `#111318` | Paper-white / obsidian main canvas, dialogs |
| `--surface-raised` | `#f2f4f7` | `#171a21` | Controls, code blocks, secondary buttons |
| `--surface-hover` | `#ebedf2` | `#1f232c` | Hover backgrounds |
| `--border` | `#e6e8ee` | `#232732` | 1px hairline separators |
| `--border-strong` | `#767d8a` | `#6d7586` | Input & interactive control boundaries (`>= 3:1`) |
| `--text` | `#111318` | `#f3f4f6` | Primary text |
| `--text-muted` | `#555c68` | `#b2b8c4` | Secondary text (`>= 4.5:1`) |
| `--text-subtle` | `#555c68` | `#9198a7` | Metadata, table headers, hints (`>= 4.5:1`) |
| `--accent` | `#047857` | `#34d399` | Primary button fill, active accent, links |
| `--accent-hover` | `#065f46` | `#6ee7b7` | Accent hover state |
| `--accent-contrast` | `#ffffff` | `#042117` | Text on `--accent` fill (`>= 5.4:1`) |
| `--focus-ring` | `#047857` | `#6ee7b7` | Keyboard `:focus-visible` outline (`2px solid`) |
| `--danger` / `--danger-contrast` | `#be123c` / `#ffffff` | `#fb7185` / `#190409` | Destructive action fill and error text |
| `--status-queued-{fg,bg,border}` | `#78350f` / `#fef7e0` / `#b45309` | `#fcd34d` / `#271b07` / `#d97706` | Queued status (amber) |
| `--status-active-{fg,bg,border}` | `#1e3a8a` / `#e8f0fe` / `#2563eb` | `#93c5fd` / `#101e38` / `#3b82f6` | Active status (blue) |
| `--status-completed-{fg,bg,border}` | `#065f46` / `#e4f7ee` / `#047857` | `#6ee7b7` / `#08231a` / `#10b981` | Completed status (green) |
| `--status-dead-{fg,bg,border}` | `#9f1239` / `#fcebef` / `#be123c` | `#fda4af` / `#281018` / `#f43f5e` | Dead status (red) |
| `--status-neutral-{fg,bg,border}` | `#3c424d` / `#f2f4f7` / `#767d8a` | `#b2b8c4` / `#171a21` / `#6d7586` | Reserved for future `cancelled` / `paused` |
| `--shadow-{sm,md,lg}` | Subtle slate elevation | Deep dark elevation + inner rim | Popovers, toasts, and `<dialog>` layers |
| `--chart-1..6` | Reserved palette | Reserved palette | Reserved for future telemetry (`L-010`); unused now |

### 6.2 Typography (`client/src/styles/fonts.css`)

Self-hosted Latin-subset variable fonts bundled by Vite (`font-display: swap`; zero third-party font requests). Only `Inter Variable` is preloaded in production `index.html`.

- **UI Sans (`--font-sans`):** `'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif`
- **Editorial Serif (`--font-serif`):** `'Newsreader Variable', Georgia, Cambria, 'Times New Roman', Times, serif` for warm-paper Landing display headlines and section headings.
- **Mono (`--font-mono`):** `'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace` for job types, IDs, JSON payloads/results, attempts (`1/3`), and timestamps (`tabular-nums`).

| Token | Size / line height | Usage |
|---|---|---|
| `text-xs` | 12 / 16 px | Table headers, timestamps, helper hints. |
| `text-sm` | 14 / 20 px | Body copy, controls, table rows (`~44 px`). |
| `text-base` | 16 / 24 px | Auth form inputs and emphasized copy. |
| `text-lg` | 18 / 28 px | Section titles. |
| `text-xl` | 20 / 28 px | Page title on compact screens. |
| `text-2xl` | 24 / 32 px | Desktop page title. |
| `text-3xl` | 30 / 36 px | KPI metric emphasis (`tabular-nums`). |

### 6.3 Spacing, radius, and shadows

- Spacing base: 4 px; consistent `24 px` (`p-6`) and `32 px` (`lg:px-8`) page padding centered at `--content-max-width: 1280px`.
- Control heights: `36 px` compact (`sm`), `40 px` default (`md`), `44 px` touch/mobile (`lg` and icon drawers).
- Radius: `--radius-sm` (`6 px`), `--radius-md` (`8 px`), `--radius-lg` (`10 px` panels/tables), `--radius-xl` (`14 px` dialogs), `9999px` status badges.
- Elevation: subtle hairline borders (`--border`) separate data regions; `--shadow-md` and `--shadow-lg` are reserved for floating menus, toasts, and modal dialogs.

### 6.4 Icons and motion (`client/src/styles/motion.css`, `client/src/lib/motion.js`)

- Icons use `lucide-react` exclusively.
- Motion tokens: `--dur-fast: 120ms`, `--dur-base: 200ms`, `--dur-slow: 320ms`, `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, plus `MOTION_SPRING` for layout springs.
- Animated properties are restricted to `transform` and `opacity` (plus color/border/background transitions on hover or theme switch).
- **CSS motion:** button press (`scale(0.98)`), skeleton gradient shimmer (`.ql-skeleton`), active status pulse (`.ql-status-pulse`), sidebar drawer transition, and `<dialog>` open/close (`@starting-style`, `transition-behavior: allow-discrete`, `overlay`, with instant fallback).
- **`motion` (`LazyMotion` + `domAnimation`, `strict`):** wrapped in `<MotionConfig reducedMotion="user">` in `App.jsx` for route transitions (`opacity` + `6 px` `y`, `160 ms`) and upcoming polling-safe list/number/landing choreography in UI-2/UI-3.
- **Reduced motion:** both `MotionConfig` and `@media (prefers-reduced-motion: reduce)` disable spatial transitions, pulses, spinners, and shimmers while keeping UI state and final opacity visible.

## 7. Component library contract

| Component / Module | Key props / API | Behaviour |
|---|---|---|
| `ThemeProvider` / `useTheme` | `mode` (`system`/`light`/`dark`), `resolvedTheme`, `setMode` | Syncs `<html data-theme>`, `color-scheme`, `<meta name="color-scheme">`, `localStorage`, and OS `change` events. |
| `QueueLensMark` | `className?` | Custom optical-viewfinder and staggered-queue SVG brand mark paired with `favicon.svg`. |
| `ThemeToggle` | `compact?` | Accessible 3-state capsule `radiogroup` (`System`, `Light`, `Dark`) with arrow-key support and emerald active state. |
| `AppShell` | `Outlet` | Authenticated shell with skip link, persistent sidebar collapse, and route motion. |
| `Sidebar` | `mobileOpen`, `onClose`, `collapsed`, `onToggleCollapse` | Desktop collapsible icon rail (`68 px` / `240 px`); mobile focus-managed drawer + footer status pill. |
| `Topbar` | `title`, `user`, `onSignOut`, `onMenuClick` | Sticky header with `ThemeToggle` and `AccountMenu` disclosure (`aria-expanded`, `Escape` + outside click). |
| `PageHeader` | `title`, `description`, `actions` | Title, subtle bottom rule, primary action slot. |
| `Button` / `IconButton` | `variant`, `size`, `loading`, `label` | Tactile press, accessible disabled/loading states, 36–44 px targets. |
| `Input` / `Textarea` / `Select` | `invalid?`, `mono?` | Tokenized form controls using native HTML elements and theme-aware autofill. |
| `FormField` | `label`, `htmlFor`, `error`, `hint`, `required` | Programmatic label, hint, and `role="alert"` error IDs. |
| `Panel` | `tone`, `padding`, `as?` | Flat bordered container (`default`, `raised`, `danger`). |
| `TableContainer`..`TableCell` | `caption`, `sticky?` | Semantic accessible data table with sticky header and `~44 px` rows. |
| `JobStatusBadge` | `status` | Renders icon + text + token styles solely from `JOB_STATUS_MAP`. |
| `JobTypeBadge` / `PriorityBadge` | `type` / `priority` | Mono type chip and priority emphasis chip. |
| `ModalDialog` / `ConfirmDialog` | `open`, `onClose`, `title`, `busy?` | Native `<dialog>` (`showModal()`/`close()`) with animated entry and Escape protection. |
| `EmptyState` / `ErrorState` / `InlineAlert` | `title`, `description`/`message`, `action`/`onRetry` | Tokenized empty SVG card, persistent retryable error alert, and inline alerts. |
| `Skeleton` / `ToastProvider` | `variant` (`card`, `row`, `table`, `panel`) | Tokenized shimmer placeholders and `aria-live="polite"` notifications. |
| `AnimatedNumber` / `RelativeTime` / `RefetchIndicator` | `value`, `active` | Tweens only on actual count change, `<time title={absolute}>`, non-blocking poll pill. |
| `LandingPage` / `AuthLayout` / `NotFoundPage` | Route | Lazy-loaded warm-paper `/` overview, split warm-paper auth shell, and styled `404` route. |
| `UiKitchenSinkPage` (`/__ui`) | Dev-only (`import.meta.env.DEV`) | Showcases all UI primitives across themes; omitted from production bundles. |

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

## 10. Theme switching & multi-mode rules

- **Default mode (`system`):** `client/index.html` loads a synchronous, non-deferred, same-origin script (`/theme-init.js` from `client/public/theme-init.js`) inside `<head>` before first paint—compatible with Helmet's strict `script-src 'self'` CSP—to read `localStorage['ql-theme']` inside `try/catch`, fall back to `prefers-color-scheme`, and set `data-theme="light|dark"`, `data-theme-mode`, `style.colorScheme`, and `<meta name="color-scheme">` on `<html>` (zero FOUC).
- While `mode === 'system'`, `ThemeProvider` listens to `matchMedia('(prefers-color-scheme: dark)')` `change` events and cross-tab `storage` events.
- User toggles apply `data-theme-switching="true"` for `150 ms` on background/border/color properties only (never on first paint or under `prefers-reduced-motion: reduce`).
- Never use CSS `invert()`/filter hacks; style scrollbars (`scrollbar-color`), form controls (`color-scheme`), text `::selection`, and `:-webkit-autofill` explicitly for both themes.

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
- Recharts or telemetry visualizations beyond reserved `--chart-1..6` tokens (`L-010`).
- Command palette, customizable dashboards, SSE live indicators (`L-001`), i18n, and new backend endpoints for sparklines.
- Radix UI / `shadcn` component library migration (QueueLens uses native `<dialog>` and `<select>`).

## 13. How to add a status or page

### Adding a status

1. Ensure non-neutral status tokens (`--status-<name>-{fg,bg,border}`) exist in `client/src/styles/tokens.css` for both Light and Dark themes (or reuse `--status-neutral-*`).
2. Add one entry to `JOB_STATUS_MAP` in `client/src/lib/jobStatus.js` (`label`, `Icon`, `badgeClasses`, `accentColor`, `borderAccentColor`, `pulse`, `spin`). `JobStatusBadge` and `JOB_STATUS_LABELS` update automatically.

### Adding a page

1. Create the feature page component under `client/src/features/<area>/<PageName>.jsx`, call `useDocumentTitle('<Title>')`, and consume semantic tokens only.
2. Register the `<Route>` in `client/src/app/routes.jsx` (wrapping authenticated views in `<ProtectedRoute><AppShell /></ProtectedRoute>`, or lazy-loading public heavy routes) and add its header title mapping to `ROUTE_TITLES` in `client/src/components/layout/AppShell.jsx`.
3. Wrap shared primitives (`PageHeader`, `Panel`, `TableContainer`, `EmptyState`, `ErrorState`, `Skeleton`) rather than inventing new card/button styles.

## 14. Audit, contrast, bundle & Lighthouse report (`UI-4`)

### 14.1 WCAG Contrast Audit (`npm run audit:contrast -w client`)

All **35 semantic token pairs** (`140` checks across console Light/Dark and warm-paper Landing Light/Dark) pass (`4.5:1` minimum for text pairs, `3.0:1` minimum for focus rings, input borders, and status borders). Key pairs:

- Primary text (`--text` on `--surface`): `18.58:1` Light (`17.49:1` Paper) / `16.88:1` Dark (`14.32:1` Paper Dark)
- Muted text (`--text-muted` on `--surface`): `6.74:1` Light (`7.74:1` Paper) / `9.33:1` Dark (`8.90:1` Paper Dark)
- Accent button (`--accent-contrast` on `--accent`): `5.48:1` Light / `8.84:1` Dark
- Focus ring (`--focus-ring` on `--surface`): `5.48:1` Light / `12.19:1` Dark (`10.69:1` Paper Dark)
- Strong border (`--border-strong` on `--surface`): `4.14:1` Light (`4.90:1` Paper) / `4.02:1` Dark (`4.11:1` Paper Dark)
- Status pairs (`--status-{queued,active,completed,dead}-fg` on `bg`): `>= 6.89:1` Light / `>= 9.21:1` Dark

### 14.2 Bundle report (`npm run build -w client`)

| Phase | Main JS chunk | CSS | Split Landing / Route Chunks | Self-hosted Fonts |
|---|---|---|---|---|
| Baseline (`main` pre-UI) | `364.67 kB` (`109.64 kB` gzip) | `25.36 kB` (`5.69 kB` gzip) | Single bundle | System font only |
| `UI-1`–`UI-3` (before route splitting) | `521.95 kB` (`161.13 kB` gzip) | `46.88 kB` (`9.14 kB` gzip) | `LandingPage`: `15.46 kB` (`4.40 kB` gzip) | `Inter` (`48.36 kB`, preloaded) + `JetBrains Mono` (`40.40 kB`) |
| `UI-4` (route lazy-loading + warm-paper landing/auth polish) | `422.43 kB` (`137.41 kB` gzip) | `51.93 kB` (`10.13 kB` gzip) | `LandingPage` `13.30 kB`, `DashboardPage` `25.62 kB`, `JobDetailsPage` `13.39 kB`, `CreateJobDialog` `15.12 kB`, `JobsPage` `6.85 kB`, `DLQPage` `6.16 kB`, `LoginPage` `4.08 kB`, `RegisterPage` `6.05 kB`, `NotFoundPage` `1.89 kB` | `Inter` (`48.36 kB`, preloaded) + `JetBrains Mono` (`40.40 kB`) + `Newsreader` (`58.08 kB`) |

Main-chunk delta vs. pre-UI baseline after UI-4 route splitting: **`+57.76 kB` raw (`+27.77 kB` gzip)** including React Router lazy runtime + `motion` `LazyMotion`.

### 14.3 Lighthouse Scores (Production Express `client/dist`, Lighthouse `13.8.0`)

Targets: Accessibility `>= 95`, Best Practices `>= 95`, Performance `>= 90` on landing.

| Route | Theme | Performance | Accessibility | Best Practices | LCP | CLS |
|---|---|---:|---:|---:|---:|---:|
| `/` (`landing`) | Light | 100 | 100 | 96 | `0.9 s` | `0.002` |
| `/` (`landing`) | Dark | 100 | 100 | 96 | `0.9 s` | `0.002` |
| `/login` | Light | 100 | 100 | 96 | `0.9 s` | `0` |
| `/login` | Dark | 100 | 100 | 96 | `0.9 s` | `0` |
| `/dashboard` | Light | 100 | 100 | 100 | `0.9 s` | `0.046` |
| `/dashboard` | Dark | 99 | 100 | 100 | `0.9 s` | `0.046` |

Note on `Best Practices = 96` on unauthenticated `/` and `/login`: `AuthProvider` probes `GET /api/auth/me` on boot and receives an expected HTTP `401`, which Chrome records in `errors-in-console`; once authenticated on `/dashboard`, Best Practices reaches `100`.
