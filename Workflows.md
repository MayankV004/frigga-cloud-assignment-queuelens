# QueueLens — Development & Operational Workflows

Practical, verified workflows for developing, testing, observing, maintaining, and releasing changes in `queuelens`.

---

## 1. Clean-Clone Environment Setup

Prerequisites: **Node.js `>= 26.0.0`** (matches `.nvmrc` = `26`), **Docker**, and **Docker Compose**.

```bash
# 1. Boot MongoDB 8 and initialize single-node replica set rs0 (required for transactions)
docker compose up -d
docker compose exec mongo mongosh --quiet --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })"

# 2. Install workspace dependencies cleanly
npm ci

# 3. Configure environment (set a random >= 32-char JWT_SECRET and >= 16-char METRICS_AUTH_TOKEN)
cp .env.example .env

# 4. Sync MongoDB indexes across User, Job, and JobEvent (including partial retention indexes)
npm run migrate -w server

# 5. Optional: seed demo user (demo@example.test / DemoPass!234) and 8 curated jobs
npm run seed:demo
```

---

## 2. Daily Local Development Workflow

Run API + Vite frontend in one terminal and the worker process in another:

```bash
# Terminal 1: Express API (:5000) + Vite React dev server (:5173)
npm run dev

# Terminal 2: Independent background worker process
npm run dev:worker
```

- **App URL:** `http://localhost:5173` (Vite proxies `/api/*` to Express on `:5000`).
- **UI Primitive Gallery (dev-only):** `http://localhost:5173/__ui` (`import.meta.env.DEV`; stripped from production builds).

---

## 3. Production Build & Single-Origin Local Runtime

Verify the compiled SPA served directly by Express 5 (`/{*splat}` fallback) and strict CSP headers:

```bash
# 1. Compile client/dist
npm run build

# 2. Terminal 1: Start Express API serving client/dist at http://localhost:5000
NODE_ENV=production APP_ORIGIN=http://localhost:5000 COOKIE_SECURE=false npm run start -w server

# 3. Terminal 2: Start worker in production mode
NODE_ENV=production npm run worker -w server
```

> `APP_ORIGIN=http://localhost:5000` is required so `createRequireSameOrigin` accepts requests from the single-origin Express URL, and `COOKIE_SECURE=false` allows the `HttpOnly` session cookie over local `http://`.

---

## 4. Full Verification & CI Gate Workflow

Every change should pass the same gates configured in [`.github/workflows/ci.yml`](./.github/workflows/ci.yml):

```bash
# 1. ESLint 9 across root, server, and client
npm run lint

# 2. Server unit tests + Client Vitest/RTL tests
npm test

# 3. Backend integration suite against MongoDB rs0 (rate limiting disabled for test burst speed)
RATE_LIMIT_ENABLED=false MONGODB_TEST_URI='mongodb://127.0.0.1:27017/queuelens_test?replicaSet=rs0' npm run test:integration

# 4. Build client production bundle
npm run build

# 5. Playwright E2E suite (first-time Chromium install: npx --workspace=client playwright install chromium)
#    Boots isolated API + worker on port 5055 against queuelens_e2e and cleans up e2e-* users automatically
npm run test:e2e
```

Additional targeted checks:
- **WCAG AA contrast audit** (all 35 semantic token pairs / 140 checks in console & paper themes):
  ```bash
  npm run audit:contrast -w client
  ```
- **Production dependency audit:**
  ```bash
  npm audit --omit=dev
  ```

---

## 5. Worker Metrics, Prometheus & Grafana Workflow

Because the worker runs separately from the Express API, telemetry is served on an isolated bearer-protected HTTP server (`METRICS_PORT=9101`) and visualized via the optional Docker Compose `observability` profile.

### Option A — Curl raw Prometheus metrics locally
```bash
# Ensure METRICS_ENABLED=true and METRICS_AUTH_TOKEN (>= 16 chars) in .env, with worker running:
curl -H "Authorization: Bearer $METRICS_AUTH_TOKEN" http://127.0.0.1:9101/metrics
```
> Expect `401` if the header is missing/wrong, and `404` if hitting Express on `:5000/metrics`.

### Option B — Live Grafana dashboard (`http://localhost:3001`)
1. In `.env`, allow the Dockerized Prometheus container to reach the host worker via `host.docker.internal`:
   ```dotenv
   METRICS_ENABLED=true
   METRICS_HOST=0.0.0.0
   METRICS_PORT=9101
   METRICS_AUTH_TOKEN=replace-with-local-metrics-token
   ```
2. Start the host worker (`npm run dev:worker`) and boot Prometheus (`:9090`) + Grafana (`:3001`):
   ```bash
   docker compose --profile observability up -d
   ```
3. Open **http://localhost:3001** (default credentials `admin` / `admin`, overridable via `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`) → **Dashboards → QueueLens → QueueLens — Worker & Queue Telemetry** (`5s` auto-refresh).
4. Stop observability services without losing MongoDB data:
   ```bash
   docker compose --profile observability stop prometheus grafana
   ```

---

## 6. Database Maintenance, Seeding & Retention Workflow

- **Sync indexes safely (idempotent):**
  ```bash
  npm run migrate -w server
  ```
- **Reseed demo workspace (`demo@example.test` / `DemoPass!234`):**
  ```bash
  npm run seed:demo
  # Supports flags such as --reset-demo or --count=N
  ```
- **Run retention cleanup on demand** (also runs automatically in the worker every `RETENTION_INTERVAL_MS`, default `3600000` ms):
  ```bash
  npm run retention
  ```
  Requires valid env configuration (`MONGODB_URI`, `JWT_SECRET`). Deletes expired `completed` (`30d`) and `dead` (`90d`) jobs together with matching `JobEvent`s in transactions, and unsets `idempotencyKey`/`requestFingerprint` after `24h`.

---

## 7. Making Changes Safely (UI, API, Worker)

1. **Before coding:** Check [`memory.md`](./memory.md) invariants so changes do not break `rs0` transaction boundaries, the claim query index, `JOB_STATUS_MAP`, `requestFingerprint`, or `assertMetricLabelCompliance`.
2. **UI changes:**
   - Reuse shared primitives under `client/src/components/ui/` and semantic CSS tokens in `client/src/styles/tokens.css`.
   - Keep `.ql-landing-paper` strictly scoped to `/` landing, `/login`, `/register`, and `*` (`NotFoundPage`); keep the console light/dark tokens distinct.
   - Verify both `light` and `dark` themes, `prefers-reduced-motion: reduce`, keyboard navigation / `<dialog>` `Escape`, and `360 px` / `1440 px` viewports (Playwright tests cover these assertions).
3. **Sync docs:** Keep `README.md`, `CHANGELOG.md`, `docs/UI_DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/FOLDER_STRUCTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, and `docs/TESTING_AND_QA.md` aligned with code changes before merging.
4. **Verify & push:** Run `npm run lint`, `npm test`, `npm run test:integration` (when server/DB logic changed), `npm run build`, and `npm run test:e2e` cleanly before pushing or merging to `main`.

---

## 8. Troubleshooting & Rollback Playbook

| Symptom | Cause | Fix |
|---|---|---|
| Transaction error on job create/claim/retry | MongoDB started without `rs0` initiated | Run `docker compose exec mongo mongosh --quiet --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })"` |
| Browser `403` / session cookie rejected locally | `APP_ORIGIN` or `COOKIE_SECURE` mismatch against served port | Set `APP_ORIGIN=http://localhost:5000` and `COOKIE_SECURE=false` when serving `client/dist` locally from Express |
| Prometheus target `DOWN` in Docker observability | Worker bound to `127.0.0.1` instead of `0.0.0.0` or token mismatch | Set `METRICS_HOST=0.0.0.0` in `.env` and restart `npm run dev:worker` + Prometheus container |
| `runRetention.js` fails in CLI/E2E with `JWT_SECRET` error | `getEnv()` validates full server env schema even for retention CLI | Ensure `JWT_SECRET` (`>= 32` chars) and `MONGODB_URI` are present in `.env` or subprocess env |
| Need to roll back a bad commit | Regression discovered post-merge | `git checkout <verified-commit>` or `git revert <commit>` → `npm ci` → `npm run build` → `npm run migrate -w server` → run `lint`, `test`, `test:integration`, `test:e2e` |
