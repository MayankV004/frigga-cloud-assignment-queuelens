# QueueLens — Repository Structure and Module Boundaries

**Version:** 1.0  
**Date:** 2026-12-15  
**Repository name:** `queuelens`

## 1. Repository tree

```text
queuelens/
├── .github/
│   └── workflows/
│       └── ci.yml                         # CI: install, lint, test (Docker/service rs0 MongoDB), build
├── client/                                # React SPA workspace
│   ├── e2e/
│   │   └── queuelens.spec.js              # Playwright E2E tests (Smoke-01/02, auth expiry, dialog, 360px)
│   ├── playwright.config.js               # Playwright config spawning API + worker over client/dist
│   ├── public/
│   │   ├── favicon.svg                    # Application favicon
│   │   └── theme-init.js                  # CSP-safe synchronous blocking pre-paint theme script
│   ├── scripts/
│   │   ├── captureScreenshots.mjs         # Automated Light/Dark x 360/1440 screenshot & overflow audit
│   │   └── verifyContrast.mjs             # Automated WCAG AA contrast check across tokens.css
│   ├── src/
│   │   ├── app/
│   │   │   ├── App.jsx                    # Root providers and app composition
│   │   │   ├── queryClient.js              # TanStack Query defaults
│   │   │   └── routes.jsx                 # Public/protected route definitions (no /account route; AccountMenu lives in Topbar)
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   ├── AppShell.jsx           # Authenticated shell
│   │   │   │   ├── Sidebar.jsx            # Main navigation
│   │   │   │   └── Topbar.jsx             # Page header/account menu
│   │   │   ├── marketing/
│   │   │   │   └── LifecycleSimulation.jsx # Client-side hero & auth simulation board
│   │   │   ├── jobs/
│   │   │   │   ├── AttemptsIndicator.jsx   # Attempt progress and retry generation display
│   │   │   │   ├── JobStatusBadge.jsx     # queued/active/completed/dead label
│   │   │   │   ├── JobTypeBadge.jsx       # Allowlisted type label
│   │   │   │   ├── PriorityBadge.jsx      # Priority number/label
│   │   │   │   ├── JobTable.jsx           # Desktop job table
│   │   │   │   ├── JobCard.jsx            # Mobile job card
│   │   │   │   ├── JobFilters.jsx         # Controlled filter toolbar
│   │   │   │   ├── EventTimeline.jsx      # Chronological job events
│   │   │   │   ├── PayloadViewer.jsx      # Safe read-only JSON display
│   │   │   │   ├── ResultViewer.jsx       # Safe read-only result/error display
│   │   │   │   ├── EventTimeline.test.jsx
│   │   │   │   ├── JobFilters.test.jsx
│   │   │   │   └── JobStatusBadge.test.jsx
│   │   │   └── ui/                        # Tokenized native primitives (Button, IconButton, Input, Select, Panel, Table, AnimatedNumber, RelativeTime, RefetchIndicator, ThemeProvider, ThemeToggle, ModalDialog, etc.)
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   │   ├── authApi.js             # Auth fetch functions
│   │   │   │   ├── authContext.js
│   │   │   │   ├── AuthLayout.jsx         # Split >=1024px / centered <1024px auth wrapper
│   │   │   │   ├── AuthProvider.jsx       # Current-user query/context
│   │   │   │   ├── LoginPage.jsx
│   │   │   │   ├── LoginPage.test.jsx
│   │   │   │   └── RegisterPage.jsx
│   │   │   ├── dashboard/
│   │   │   │   ├── dashboardApi.js
│   │   │   │   ├── DashboardPage.jsx
│   │   │   │   ├── DashboardPage.test.jsx
│   │   │   │   └── StatCard.jsx
│   │   │   ├── dev/
│   │   │   │   └── UiKitchenSinkPage.jsx  # Dev-only /__ui primitive gallery (tree-shaken in prod)
│   │   │   ├── landing/
│   │   │   │   ├── LandingPage.jsx        # Lazy-loaded public / landing page
│   │   │   │   └── LandingPage.test.jsx
│   │   │   ├── not-found/
│   │   │   │   └── NotFoundPage.jsx       # Styled 404 route fallback
│   │   │   └── jobs/
│   │   │       ├── jobsApi.js             # Job REST functions
│   │   │       ├── JobsPage.jsx
│   │   │       ├── JobsPage.test.jsx
│   │   │       ├── JobDetailsPage.jsx
│   │   │       ├── JobDetailsPage.test.jsx
│   │   │       ├── DLQPage.jsx
│   │   │       ├── DLQPage.test.jsx
│   │   │       ├── CreateJobDialog.jsx
│   │   │       ├── CreateJobDialog.test.jsx
│   │   │       └── RetryConfirmationDialog.jsx
│   │   ├── hooks/
│   │   │   ├── useCurrentUser.js
│   │   │   ├── useDocumentTitle.js
│   │   │   ├── useTheme.js                # 3-state theme hook (system/light/dark)
│   │   │   └── useToast.js
│   │   ├── lib/
│   │   │   ├── apiClient.js               # Same-origin fetch wrapper
│   │   │   ├── formatters.js              # Date/number display helpers (re-exports JOB_STATUS_LABELS)
│   │   │   ├── formatters.test.js
│   │   │   ├── jobStatus.js               # Single source of truth status map (color, icon, label)
│   │   │   ├── motion.js                  # Shared spring and transition curves
│   │   │   ├── queryKeys.js               # Stable TanStack Query keys
│   │   │   ├── siteConfig.js              # Centralized product name, summary, & GitHub URL
│   │   │   └── themeContext.js            # Storage/DOM helpers and React theme context
│   │   ├── styles/
│   │   │   ├── fonts.css                  # Self-hosted Latin Inter & JetBrains Mono @font-face
│   │   │   ├── index.css                  # Tailwind import, root native UI & autofill theming
│   │   │   ├── motion.css                 # Dialog @starting-style, shimmer, pulse, reduced-motion rules
│   │   │   └── tokens.css                 # Light & Dark palette and semantic CSS variables
│   │   ├── test/
│   │   │   └── setup.js                   # Testing Library setup
│   │   ├── App.jsx
│   │   ├── App.test.jsx
│   │   └── main.jsx                       # React entry point
│   ├── index.html
│   ├── vite.config.js                     # Vite config + /api dev proxy
│   ├── vitest.config.js                   # Client jsdom Vitest config
│   └── package.json
├── server/                                # Express API and worker workspace
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js                     # Validated environment config
│   │   │   └── database.js                # Mongoose connection/index/replica-set readiness
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── jobController.js
│   │   │   └── dashboardController.js
│   │   ├── middleware/
│   │   │   ├── authenticate.js             # Cookie JWT + authVersion check
│   │   │   ├── validate.js                 # Zod request validation
│   │   │   ├── requestId.js                # Request correlation ID
│   │   │   ├── rateLimiters.js              # Login/register/create-job limits
│   │   │   ├── requireSameOrigin.js         # Unsafe-method origin validation
│   │   │   ├── notFound.js
│   │   │   └── errorHandler.js              # Consistent API errors
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Job.js
│   │   │   └── JobEvent.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── jobRoutes.js
│   │   │   ├── dashboardRoutes.js
│   │   │   └── healthRoutes.js
│   │   ├── schemas/
│   │   │   ├── authSchemas.js
│   │   │   ├── jobSchemas.js
│   │   │   └── handlerSchemas.js
│   │   ├── services/
│   │   │   ├── authService.js
│   │   │   ├── jobService.js
│   │   │   ├── eventService.js
│   │   │   ├── dashboardService.js
│   │   │   └── retentionService.js          # Bounded transactional terminal retention & idempotency expiry
│   │   ├── jobs/
│   │   │   ├── registry.js                 # Fixed handler allowlist
│   │   │   └── handlers/
│   │   │       ├── sendEmailHandler.js
│   │   │       ├── generateReportHandler.js
│   │   │       └── resizeImageHandler.js
│   │   ├── metrics/
│   │   │   ├── workerMetrics.js             # Allowlisted Prometheus instruments + worker_id bucketing
│   │   │   └── metricsServer.js             # Bearer-authenticated internal HTTP /metrics server
│   │   ├── workers/
│   │   │   ├── worker.js                   # Worker process entry point
│   │   │   ├── workerLoop.js               # Bounded-concurrency polling loop
│   │   │   ├── claimNextJob.js              # Atomic job claim
│   │   │   ├── jobProcessor.js              # Execute and persist outcome
│   │   │   ├── jobTransitions.js            # Allowed transitions and failure/expiry persistence
│   │   │   ├── heartbeat.js                 # Lease extension
│   │   │   ├── leaseRecovery.js              # Expired lease recovery (independent timer)
│   │   │   └── shutdown.js                  # SIGTERM/SIGINT handling
│   │   ├── utils/
│   │   │   ├── AppError.js
│   │   │   ├── backoff.js
│   │   │   ├── asyncHandler.js
│   │   │   ├── logger.js
│   │   │   └── requestFingerprint.js       # Canonical request fingerprint for 409 IDEMPOTENCY_CONFLICT
│   │   ├── app.js                           # Express app; no listen() call
│   │   └── server.js                        # API bootstrap/listen/static SPA
│   ├── scripts/
│   │   ├── cleanupE2eUser.js              # Deletes synthetic e2e-* test user & jobs after E2E runs
│   │   ├── runRetention.js                # One-shot retention cleanup CLI
│   │   ├── seedE2eRetentionFixture.js     # E2E helper seeding aged terminal + live queued fixture
│   │   ├── seedDemo.js                    # Creates synthetic demo jobs (implemented in P4)
│   │   └── migrate.js                     # Explicit index/data migrations
│   ├── tests/
│   │   ├── unit/
│   │   │   ├── backoff.test.js
│   │   │   ├── env.test.js
│   │   │   ├── handlerSchemas.test.js
│   │   │   ├── jobState.test.js
│   │   │   ├── metrics.test.js
│   │   │   ├── models.test.js
│   │   │   ├── requestFingerprint.test.js
│   │   │   └── retention.test.js
│   │   ├── integration/
│   │   │   ├── auth.test.js
│   │   │   ├── health.test.js
│   │   │   ├── jobsApi.test.js
│   │   │   ├── leaseRecovery.test.js
│   │   │   ├── metrics.test.js
│   │   │   ├── workerClaim.test.js
│   │   │   ├── retryAndDlq.test.js
│   │   │   └── retention.test.js
│   │   └── setup/
│   │       ├── database.js
│   │       └── fixtures.js
│   ├── package.json
│   └── vitest.config.js
├── docs/
│   ├── README.md                            # Documentation index
│   ├── code0-development-log.md              # Actual Code0 prompt/use/verification evidence
│   ├── assets/                               # Historical P6 MVP screenshots and demo MP4
│   ├── ui/
│   │   └── screenshots/                      # UI-4 Light/Dark x 360px/1440px screenshots across all screens
│   ├── explain/                              # Post-MVP architecture explain-back notes
│   │   ├── L-004-retention-archiving.md
│   │   ├── L-007-prometheus-metrics.md
│   │   └── L-011-playwright-e2e.md
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── TECH_STACK.md
│   ├── UI_DESIGN.md
│   ├── FOLDER_STRUCTURE.md
│   ├── TESTING_AND_QA.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── CODING_AGENT_PROMPT.md
├── observability/                            # Optional Prometheus + Grafana Compose observability stack
│   ├── prometheus/
│   │   └── prometheus.yml                    # Scrapes worker /metrics with bearer credentials file
│   └── grafana/
│       ├── provisioning/
│       │   ├── datasources/
│       │   │   └── prometheus.yml            # Auto-provisions Prometheus datasource
│       │   └── dashboards/
│       │       └── dashboards.yml            # Auto-loads dashboards from /var/lib/grafana/dashboards
│       └── dashboards/
│           └── queuelens-worker.json         # QueueLens — Worker & Queue Telemetry dashboard
├── CHANGELOG.md                              # Versioned changes across P0–P7c
├── docker-compose.yml                       # Single-node MongoDB rs0 + optional observability profile
├── .env.example                             # Names/descriptions only; no secrets
├── .gitignore
├── .nvmrc                                   # 26 (or exact selected Node 26 patch)
├── eslint.config.js                         # Flat ESLint 9 config for client and server
├── package.json                             # npm workspaces and root scripts
├── package-lock.json                        # Committed reproducible lockfile
└── README.md                                 # Submission-facing project overview
```

## 2. Module boundaries and import rules

### Backend dependency direction

`routes -> controllers -> services -> models` is the normal request flow. Middleware is composed by `app.js` and does not import controllers. Worker modules may call services/models and handlers; API controllers must never import worker entry points.

| Module | May import | Must not import |
|---|---|---|
| `routes/` | Controllers, middleware, schemas | Mongoose models directly; worker code |
| `controllers/` | Services, AppError, asyncHandler | Mongoose query definitions for business rules; UI code |
| `services/` | Models, schemas, utils, event service | Express `req`/`res`; React code |
| `models/` | Mongoose | Controllers, services, worker loop |
| `workers/` | Models, job handlers, services, utils | Express routers/controllers |
| `jobs/handlers/` | Handler schemas, safe utilities | Arbitrary filesystem/network access; Express |
| `middleware/` | Auth service/models/config/utils | UI features; worker process |
| `config/` | Environment and database dependencies | Request-specific data |

### Frontend dependency direction

`pages/features -> API functions/hooks -> lib/apiClient`. Shared components must not call endpoint URLs directly. `components/ui` contains visual primitives and must not know about job business rules.

| Module | May import | Must not import |
|---|---|---|
| `features/*Page.jsx` | Feature components, hooks, API hooks, shared components | Server source or Mongoose models |
| `features/*Api.js` | `lib/apiClient.js`, query key helpers | JSX components |
| `components/jobs/` | Pure formatters and typed-by-convention props | Direct `fetch()` calls |
| `components/ui/` | React and styling only | Feature modules or server APIs |
| `app/` | Routes, providers, app shell | Database or secrets |

## 3. Naming conventions

| Item | Convention | Example |
|---|---|---|
| React components | PascalCase `.jsx` | `JobDetailsPage.jsx` |
| React hooks | `use` + camelCase | `useCurrentUser.js` |
| Backend modules | camelCase `.js` | `jobService.js` |
| Mongoose models | PascalCase singular | `Job.js`, `JobEvent.js` |
| MongoDB collections | lower camel plural | `jobs`, `jobEvents`, `users` |
| API paths | plural resource nouns | `/api/jobs/:jobId` |
| Environment variables | UPPER_SNAKE_CASE | `JOB_LEASE_MS` |
| Tests | source name + `.test.js` | `backoff.test.js` |
| IDs | stable prefixes in docs | `FR-001`, `P3-T02`, `US-009` |
| Job types | UPPER_SNAKE_CASE | `GENERATE_REPORT` |
| Job statuses | lowercase | `queued`, `active`, `completed`, `dead` |

## 4. Environment variable reference

Create `.env` locally from `.env.example`. Never commit the real `.env` file.

```dotenv
# API runtime
NODE_ENV=development
PORT=5000
APP_ORIGIN=http://localhost:5173
TRUST_PROXY=0
RATE_LIMIT_ENABLED=true

# Database: must support MongoDB transactions (Docker rs0 replica set)
MONGODB_URI=mongodb://127.0.0.1:27017/queuelens?replicaSet=rs0
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0

# Authentication: generate a random value of at least 32 bytes
JWT_SECRET=replace-with-a-long-random-secret-value
JWT_TTL=12h
COOKIE_NAME=ql_session
COOKIE_SECURE=false

# Worker configuration
WORKER_CONCURRENCY=2
JOB_POLL_INTERVAL_MS=1000
JOB_LEASE_MS=15000
JOB_HEARTBEAT_MS=5000
LEASE_RECOVERY_INTERVAL_MS=5000
LEASE_RECOVERY_BATCH_SIZE=20
JOB_HANDLER_TIMEOUT_MS=30000
WORKER_SHUTDOWN_GRACE_MS=10000
JOB_MAX_PAYLOAD_BYTES=16384

# Retention & archiving ([DEFAULT ASSUMED] defaults)
RETENTION_ENABLED=true
RETENTION_COMPLETED_DAYS=30
RETENTION_DEAD_DAYS=90
RETENTION_IDEMPOTENCY_HOURS=24
RETENTION_BATCH_SIZE=100
RETENTION_BATCH_PAUSE_MS=50
RETENTION_INTERVAL_MS=3600000

# Worker Prometheus metrics ([DEFAULT ASSUMED] bearer-protected port; use 0.0.0.0 if scraping from Docker Prometheus)
METRICS_ENABLED=true
METRICS_HOST=127.0.0.1
METRICS_PORT=9101
METRICS_AUTH_TOKEN=replace-with-local-metrics-token

# Logging
LOG_LEVEL=info

# Browser-visible Vite setting; must not contain secrets
VITE_API_BASE_URL=/api
```

### Environment variable descriptions

| Variable | Required | Purpose / validation |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `test`, or `production`. |
| `PORT` | API | HTTP port; defaults to 5000 in local mode. |
| `APP_ORIGIN` | Yes | Expected browser origin; exact scheme/host/port; no wildcard. |
| `TRUST_PROXY` | API | Non-negative integer hop count (`0` local default) passed to `app.set('trust proxy', ...)`. |
| `RATE_LIMIT_ENABLED` | API | Boolean (`true` default); set `false` only in isolated integration test runs that hit endpoints repeatedly. |
| `MONGODB_URI` | API + worker | Main replica-set connection string (`rs0`). |
| `MONGODB_TEST_URI` | Tests | Dedicated disposable test database; never production. |
| `JWT_SECRET` | Yes | Long random secret; minimum 32 bytes; never exposed to Vite. |
| `JWT_TTL` | Yes | JWT lifetime; default `12h` in architecture. |
| `COOKIE_NAME` | Yes | Session cookie name; default `ql_session`. |
| `COOKIE_SECURE` | Yes | `true` for HTTPS deployments; `false` for localhost HTTP demo. |
| `WORKER_CONCURRENCY` | Worker | Positive integer; default 2. |
| `JOB_POLL_INTERVAL_MS` | Worker | Poll interval when slots available; default 1000. |
| `JOB_LEASE_MS` | Worker | Lease duration; default 15000. |
| `JOB_HEARTBEAT_MS` | Worker | Lease extension interval; default 5000 and less than lease. |
| `LEASE_RECOVERY_INTERVAL_MS` | Worker | Positive integer; independent expired-lease recovery sweep interval; default 5000. |
| `LEASE_RECOVERY_BATCH_SIZE` | Worker | Positive integer; max expired leases recovered per sweep; default 20. |
| `JOB_HANDLER_TIMEOUT_MS` | Worker | Maximum handler duration; default 30000. |
| `WORKER_SHUTDOWN_GRACE_MS` | Worker | Positive integer; max ms to wait for in-flight handlers on `SIGTERM`/`SIGINT`; default 10000. |
| `JOB_MAX_PAYLOAD_BYTES` | API + worker | JSON payload cap; default 16384. |
| `RETENTION_ENABLED` | Worker | Enable periodic retention cleanup loop (`true` default `[DEFAULT ASSUMED]`). |
| `RETENTION_COMPLETED_DAYS` | Worker + CLI | Days after `completedAt` before deleting `completed` jobs (`30` `[DEFAULT ASSUMED]`). |
| `RETENTION_DEAD_DAYS` | Worker + CLI | Days after `deadAt` (`updatedAt` fallback) before deleting `dead` jobs (`90` `[DEFAULT ASSUMED]`). |
| `RETENTION_IDEMPOTENCY_HOURS` | Worker + CLI | Hours after `createdAt` before expiring `idempotencyKey`/`requestFingerprint` (`24` `[DEFAULT ASSUMED]`). |
| `RETENTION_BATCH_SIZE` | Worker + CLI | Max jobs updated/deleted per cleanup batch (`100` `[DEFAULT ASSUMED]`). |
| `RETENTION_BATCH_PAUSE_MS` | Worker + CLI | Pause in ms between cleanup batches (`50` `[DEFAULT ASSUMED]`). |
| `RETENTION_INTERVAL_MS` | Worker | Worker periodic retention cleanup interval (`3600000` `[DEFAULT ASSUMED]`). |
| `METRICS_ENABLED` | Worker | Enable internal worker `/metrics` server (`false` default in `parseEnv`; `true` in `.env.example` `[DEFAULT ASSUMED]`). |
| `METRICS_HOST` | Worker | Loopback bind address for worker metrics (`127.0.0.1` `[DEFAULT ASSUMED]`). |
| `METRICS_PORT` | Worker | Internal HTTP port for worker metrics (`9101` `[DEFAULT ASSUMED]`). |
| `METRICS_AUTH_TOKEN` | Worker | Static bearer token (>= 16 chars) required on `/metrics` when `METRICS_ENABLED=true`. |
| `LOG_LEVEL` | API + worker | Pino log level, e.g. `info` or `debug`. |
| `VITE_API_BASE_URL` | Client | Public API prefix; default `/api`; never store secret values in `VITE_` vars. |

## 5. Root npm workspace scripts

The root `package.json` and `server/package.json` should expose these commands:

| Command | Scope | Purpose |
|---|---|---|
| `npm install` | Root | Install all workspace dependencies and write lockfile. |
| `npm run dev` | Root | Start API and Vite dev server concurrently. |
| `npm run dev:worker` | Root | Start worker in a separate terminal (`npm run worker -w server`). |
| `npm run worker -w server` | Server | Run the worker process (`node src/workers/worker.js`). |
| `npm run start -w server` | Server | Run the API server serving built static SPA assets (`node src/server.js`). |
| `npm run test` | Root | Run server unit tests and client Vitest UI tests (`src`). |
| `npm run test:integration` | Root | Run server integration tests against `MONGODB_TEST_URI`. |
| `npm run test:e2e` | Root | Run Playwright E2E suite against `client/dist` + API + worker (`L-011`). |
| `npm run lint` | Root | Run ESLint 9 across `client`, `server`, and `client/e2e`. |
| `npm run build` | Root | Build the React app into `client/dist`. |
| `npm run retention` | Root | Run one-shot bounded retention cleanup (`server/scripts/runRetention.js`, `L-004`). |
| `npm run seed:demo` | Root | Create synthetic demo data (`server/scripts/seedDemo.js`, implemented in P4); requires non-production DB. |

## 6. Git ignore rules

At minimum ignore:

```gitignore
node_modules/
.env
.env.*
!.env.example
client/dist/
coverage/
test-results/
playwright-report/
*.log
.DS_Store
```

Do not ignore `package-lock.json`, docs, tests, source maps required for debugging, or screenshots selected for the README.

## 7. File ownership and change discipline

- Any API path, status value, or model field change must update `ARCHITECTURE.md` and related tests in the same task.
- Any UI route/component change must update `UI_DESIGN.md` and the component tree if material.
- Any package change must update `TECH_STACK.md` and `package-lock.json`.
- The coding agent must not create a second model for the same entity, a second worker loop, or duplicate API wrappers.
- Keep files small and single-purpose; avoid generic `helpers.js` files that accumulate unrelated functions.
