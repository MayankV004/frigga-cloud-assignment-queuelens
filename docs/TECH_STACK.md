# QueueLens — Technology Stack

**Version:** 1.0  
**Verified:** 2026-12-15  
**Constraint:** MERN is mandatory; keep infrastructure and dependency count low for a 72-hour, single-developer assessment.

## 1. Selected stack

Versions below are the planned compatibility baseline as of 2026-12-15. During P0, install the compatible stable patch versions, commit `package-lock.json`, and record the actual `npm ls` output. Do not update major versions during the assignment.

| Layer | Chosen technology | Version baseline | Why chosen | Rejected alternative | Cost | Lock-in risk |
|---|---|---|---|---|---|---|
| Runtime | Node.js | 26.x Active LTS | Current LTS line; stable runtime for API and worker. | Non-LTS Current or older Node lines. | Free/open source. | Low. |
| Language | JavaScript ES modules | Node ESM; browser ESM | Lower setup overhead for a short assessment; same language across stack. | TypeScript everywhere; useful but extra build/type configuration is not essential to the MVP. | Free. | Low. |
| Frontend | React | 19.3.x | Required MERN frontend; component model suits dashboard/forms. | Next.js; server rendering is not needed. | Free/open source. | Low–medium ecosystem lock-in. |
| Build/dev server | Vite | 8.4.x | Fast local build and dev server; Vite can proxy `/api`. | Create React App; legacy and slower setup; Next.js is out of scope. | Free/open source. | Low. |
| UI styling | Tailwind CSS | 4.x | Fast consistent utility styling and responsive layout. | Large prebuilt component framework; less control over the small developer-tool UI. | Free/open source. | Low–medium due to class conventions. |
| Components | Native HTML (`<dialog>`, `<select>`) + Tailwind CSS | Browser standard | Zero extra dependency weight; native `<dialog>.showModal()` handles top-layer focus trapping and Escape-to-close. | Radix primitives / commercial UI kits; unnecessary dependency footprint for MVP dialogs and selects. | Free. | None. |
| Linting | ESLint + React hooks/refresh plugins | 9.x (`eslint` flat config) | Enforces code quality and catches broken/unused imports in the CI `npm run lint` gate. | No linter (leaves CI gate unimplemented). | Free/open source. | Low. |
| Backend framework | Express | 5.x | Required Node backend framework; concise middleware and REST routing. | NestJS; more framework structure than needed. | Free/open source. | Low. |
| Database | MongoDB | 8.x / 9.0.x (`mongo:8` Docker `rs0`) | Required database; supports documents, indexes, atomic single-document updates and transactions. | PostgreSQL; would fail the MERN requirement. | Free (local Docker Community image). | Medium due to document model and MongoDB-specific queries. |
| ODM | Mongoose | 9.x | Schema validation, models, partial indexes (including retention), sessions and transactions. | Native MongoDB driver; more manual schema plumbing under deadline. | Free/open source. | Medium. |
| Validation | Zod | 4.x | Share a clear schema style across request and job payload validation. | Hand-written ad hoc validation; inconsistent and easy to omit. | Free/open source. | Low. |
| Auth/JWT | `jose` | 6.x | Small maintained JOSE implementation for signing/verifying JWT. | `jsonwebtoken`; viable but choose one JWT API and avoid mixing libraries. | Free/open source. | Low. |
| Password hashing | `bcryptjs` | 3.x | Pure JS implementation avoids native build tool issues for a small app. | Native `bcrypt`; may require platform build dependencies. | Free/open source. | Low. |
| Cookie parsing | `cookie-parser` | 1.x | Straightforward cookie access in Express. | Manual Cookie header parsing; error-prone. | Free/open source. | Low. |
| HTTP hardening | `helmet` | 8.x | Sets common security headers. | Manual header configuration; easy to miss defaults. | Free/open source. | Low. |
| Rate limiting | `express-rate-limit` | 8.x | Protects login/register and job creation endpoints. | Custom in-memory limiter; unnecessary custom code. | Free; in-memory store is single-process only. | Low. |
| Logging | `pino` + `pino-http` | Current compatible major versions | Structured JSON logs with low overhead and redaction. | `console.log`; unstructured and difficult to query. | Free/open source. | Low. |
| Worker metrics | `prom-client` (+ optional Prometheus/Grafana Compose profile) | 15.x | Lightweight Prometheus text exposition (`Histogram`, `Counter`, `Gauge`) on the worker's internal `/metrics` port with an optional pre-provisioned Grafana dashboard (`observability/`). | Hand-rolled text serialization or OpenTelemetry SDK (deferred to Future Work). | Free/open source. | Low. |
| Data fetching | TanStack Query | 5.x | Caching, loading/error states and controlled polling. | Redux Toolkit or Zustand for server state; unnecessary duplication. | Free/open source. | Low–medium. |
| HTTP client | Browser `fetch` | Browser built-in | No additional dependency; same-origin requests and cookies. | Axios; useful but not necessary. | Free. | None. |
| Routing | React Router | 7.x | Client-side routes for login, dashboard, jobs, detail and DLQ. | Hand-written conditional route rendering. | Free/open source. | Low. |
| Icons | Lucide React | Current stable major | Consistent line icon set. | Mixed icon packs; inconsistent visual system. | Free/open source. | Low. |
| Unit/integration tests | Vitest | 4.x | Works naturally with Vite and modern ESM. | Jest; viable but additional configuration in a Vite project. | Free/open source. | Low. |
| HTTP tests | Supertest | 7.x | Exercise Express routes without deploying a server. | Manual-only Postman testing; insufficient regression coverage. | Free/open source. | Low. |
| Browser E2E tests | Playwright (`@playwright/test`) | 1.x | Verify real browser routing, cookie auth, native `<dialog>` focus/Escape, `360 px` layout, and worker UI flows against `client/dist`. | Manual-only browser smoke checks or Cypress (heavier runtime). | Free/open source. | Low–medium (requires Chromium binary in CI). |
| UI tests | Testing Library + user-event | Current compatible majors | Test user-visible behavior rather than implementation details. | Enzyme; legacy. | Free/open source. | Low. |
| API exploration | Postman | Current desktop app | Manual endpoint verification and shareable collection. | Multiple API clients; no benefit to using several. | Free tier sufficient for local work; plan terms TBD. | Low–medium if cloud collections used. |
| Database tooling | MongoDB Compass | Current stable | Inspect jobs/events and validate persistence. | Multiple DB GUIs. | Free. | Low. |
| Source control | Git + GitHub | Current stable Git; GitHub hosted repository | Required public submission and pull-request history. | Other forge; GitHub is explicitly requested. | Public repository free. | Medium platform workflow dependence. |
| CI | GitHub Actions | Hosted workflow service | Run lint, tests and build on pushes/PRs. | Self-hosted CI; too much setup. | Usage/cost depends on account limits; check current quota. | Medium. |
| Demo runtime | Local API + separate local worker + Docker `rs0` MongoDB | Local Node + Docker | Free, zero-latency reproducible live demonstration and screen recording. | Paid Render Background Worker (deferred to Post-MVP). | Free. | None. |

*(Removed `Recharts` and `Radix` from active stack; `@playwright/test` added in P7a (`L-011`). See §5 Post-MVP / Out of Scope.)*

## 2. Runtime and package policy

- Use Node.js 26.x LTS. The official Node release schedule lists 26.x as Active LTS from October 2026; verify current patch before installing.
- React 19.3.x is the current React major/minor baseline in the official React version listing.
- Vite 8.4.x is in the current supported line. Use the latest patch within 8.4 at setup.
- Express 5.x is the active Express major line.
- MongoDB `mongo:8` (or 9.0.x Community Server) is used via Docker single-node replica set `rs0`.
- Mongoose 9.x is the current major line.
- Commit `package-lock.json` and use `npm ci` in CI and on clean installs.
- Do not run a broad dependency upgrade during the assessment unless a security fix or compatibility issue requires it.

Official version references:

- [Node.js release schedule](https://github.com/nodejs/Release)
- [React versions](https://react.dev/versions)
- [Vite releases and support](https://vite.dev/releases)
- [Express version support](https://expressjs.com/en/support/)
- [MongoDB Community Server downloads](https://www.mongodb.com/try/download/community)
- [Mongoose version support](https://mongoosejs.com/docs/version-support.html)

## 3. Dependency list by workspace

Exact patch versions are locked in `package-lock.json`; ranges below show the intended major line, not a promise that every patch is the newest.

### Root workspace

| Package | Dev/runtime | Purpose |
|---|---|---|
| `concurrently` 9.x | Dev | Run API and frontend together during development. |
| `npm` workspaces | Built-in | Share one lockfile while keeping client/server packages separate. |
| `eslint` 9.x, `@eslint/js`, `globals` | Dev | Flat-config linting for `server` and `client` in `npm run lint`. |

### `server` workspace

| Package | Purpose |
|---|---|
| `express` 5.x | REST API and production static-file serving. |
| `mongoose` 9.x | MongoDB models, indexes and transactions. |
| `zod` 4.x | Request and handler payload validation. |
| `jose` 6.x | JWT signing and verification. |
| `bcryptjs` 3.x | Password hashing. |
| `cookie-parser` 1.x | Read session cookie. |
| `helmet` 8.x | HTTP security headers. |
| `express-rate-limit` 8.x | Authentication and job-submission rate limits. |
| `pino` / `pino-http` | Structured request and worker logs. |
| `dotenv` 17.x | Local environment loading. |
| `vitest` 4.x | Unit and server tests. |
| `supertest` 7.x | HTTP integration tests. |

### `client` workspace

| Package | Purpose |
|---|---|
| `react`, `react-dom` 19.3.x | UI runtime. |
| `vite` 8.4.x, `@vitejs/plugin-react` | Frontend build/dev server + Latin primary font preload hook. |
| `tailwindcss` 4.x, `@tailwindcss/vite` | Layout/utility styling paired with semantic CSS tokens (`tokens.css`). |
| `react-router` 7.x | Client routing (including dev-only `/__ui` primitive showcase). |
| `@tanstack/react-query` 5.x | Server data fetching, caching and polling. |
| `lucide-react` | Icons. |
| `motion` | Lightweight route/list/number/simulation animations via `<LazyMotion features={domAnimation}>` and `m.*` components wrapped in `<MotionConfig reducedMotion="user">`. |
| `@fontsource-variable/inter` | Self-hosted variable UI sans-serif font (Latin subset only via `@font-face` in `fonts.css`, `font-display: swap`, preloaded). |
| `@fontsource-variable/newsreader` | Self-hosted variable editorial serif font (`--font-serif`) for warm-paper Landing display headlines (Latin subset, `font-display: swap`). |
| `@fontsource-variable/jetbrains-mono` | Self-hosted variable monospace font for job types, IDs, payloads, and tabular telemetry counts (Latin subset, `font-display: swap`). |
| `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom` | Component tests. |
| `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` | Dev linting for React hooks and Vite fast refresh. |

## 4. Hosting and budget decision

MVP runs with **zero paid hosting**:

1. Local Express API process (`npm run start -w server` or `npm run dev` with Vite proxy).
2. Local separate Node.js worker process (`npm run dev:worker` / `npm run worker -w server`).
3. Local Docker single-node MongoDB replica set (`rs0`) via `docker-compose.yml`.

Demonstration and evaluation use the public GitHub repository plus a live local run and screen recording showing all processes and MongoDB state. Managed cloud deployment (such as a Render Web Service, paid Render Background Worker, and MongoDB Atlas) is deferred to **Post-MVP / Out of Scope** so no unapproved hosting charges are incurred.

## 5. What we deliberately avoid (and Post-MVP / Out of Scope)

| Avoided technology/pattern | Reason |
|---|---|
| Redis / BullMQ | Adds an extra broker and would hide the MongoDB queue mechanics that this project is intended to demonstrate. |
| Kafka / RabbitMQ | Excessive infrastructure for a single-developer assessment MVP. |
| Kubernetes / Docker Swarm | Not needed to prove separate API and worker processes. Docker is used only to run the local single-node `rs0` MongoDB replica set. |
| Microservices | One API modular monolith plus one worker is easier to reason about and deploy. |
| Next.js | The assignment explicitly calls for React; SPA is sufficient. |
| TypeScript migration after scaffolding | Avoid switching language/toolchain mid-build. If TypeScript is chosen before P0, update all documents consistently; default is JavaScript ESM. |
| Global state library | TanStack Query covers server state; local component state covers forms and dialogs. |
| WebSockets | Polling is adequate for the demo and easier to test. |
| Real external services | They require credentials, add failure modes and are not necessary to demonstrate queue semantics. |
| Arbitrary code execution | Unsafe and outside product purpose; only a fixed handler registry is permitted. |
| More than one UI/test framework | Avoid duplicated dependencies and setup complexity. |

### Post-MVP / Out of Scope (Deferred from MVP)

| Item / Package | Purpose | Reason deferred |
|---|---|---|
| Render Web Service + Background Worker (`render.yaml`) & MongoDB Atlas | Cloud hosting for always-on worker and web server. | Render Background Workers have no free tier; MVP uses local live demo + screen recording. |
| `shadcn` CLI / Radix packages | UI component primitives. | MVP uses native HTML `<dialog>` + `<select>` and Tailwind CSS to keep dependencies minimal. |
| `recharts` 3.x | Dashboard charts beyond the four status-count `StatCard`s. | Cut per `PRD.md` §8 cut-line to protect the 72-hour MVP schedule; counts + recent jobs satisfy US-008. |

## 6. Version verification commands

Run these in P0 and save output in the development log:

```bash
node --version
npm --version
npm view react version
npm view vite version
npm view express version
npm view mongoose version
npm view zod version
```

Then install compatible versions, commit `package-lock.json`, and verify:

```bash
npm ls --depth=0
npm audit --omit=dev
```

Treat `npm audit` findings as review items; do not apply automatic major-version upgrades without checking compatibility.
