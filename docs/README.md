# QueueLens Engineering Documentation

This folder contains the product and engineering specification for the QueueLens MERN assignment project.

## Read in this order

1. [PRD.md](./PRD.md) — Problem, target users, scope, stories, requirements, risks and traceability.
2. [ARCHITECTURE.md](./ARCHITECTURE.md) — System design, job state machine, MongoDB entities, REST contract, worker/retry/lease behaviour, security and ADRs.
3. [TECH_STACK.md](./TECH_STACK.md) — Selected libraries, version baselines, dependency policy, hosting decision and avoided technologies.
4. [UI_DESIGN.md](./UI_DESIGN.md) — Routes, user flows, screen specifications, visual tokens, components and accessibility.
5. [FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md) — Repository tree, module boundaries, naming conventions, environment variables and scripts.
6. [TESTING_AND_QA.md](./TESTING_AND_QA.md) — Unit/integration/UI/E2E strategy, test matrix, manual QA, CI gates and security checks.
7. [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) — Phase/task IDs, file-level work, estimates, acceptance criteria, demos, risks and cut line.
8. [CODING_AGENT_PROMPT.md](./CODING_AGENT_PROMPT.md) — Master prompt and separate prompts for each phase when working with Code0 and a coding agent.
9. [code0-development-log.md](./code0-development-log.md) — Fill this with 3–5 actual Code0 activities and independent verification evidence.
10. [`CHANGELOG.md`](../CHANGELOG.md) — Versioned changes across P0–P7c.
11. [`docs/explain/`](./explain/) — Architecture explain-back notes for `L-011`, `L-004`, and `L-007`.

## Project snapshot

| Item | Decision |
|---|---|
| Product | QueueLens — Background Job Processing & Monitoring Platform |
| Stack | MongoDB + Express + React + Node.js (MERN) |
| Core architecture | Express API process + separate Node worker process + MongoDB replica-set database |
| Stored entities | `User`, `Job`, `JobEvent` |
| Job statuses | `queued`, `active`, `completed`, `dead` |
| Job types | `SEND_EMAIL`, `GENERATE_REPORT`, `RESIZE_IMAGE` (simulated handlers) |
| Reliability | Atomic claim, lock token, lease heartbeat/recovery, capped exponential retry, DLQ, per-user idempotency, bounded retention (`L-004`) |
| Observability & QA | Worker-only loopback Prometheus `/metrics` (`L-007`), Vitest/Supertest/Testing Library suites, and Playwright E2E (`L-011`) |
| MVP scope | Single-user-owned jobs, no organisations, no real third-party side effects |
| Assessment timebox | 72-hour deadline window; about 40 focused work-hour planning estimate |

## Non-negotiable implementation rules

- Build the worker as a separate process; do not run jobs in an Express request handler.
- Do not use Redis, BullMQ, Kafka, RabbitMQ, Kubernetes, or microservices in the MVP.
- Do not execute user-supplied code. Use the fixed handler registry.
- Do not claim exactly-once execution; design for at-least-once execution and idempotent handlers.
- Do not hard-code dashboard statistics or present placeholder processing as complete.
- Record 3–5 actual Code0 development activities with independent verification.
- Implement one phase at a time and stop for review before starting the next.

## Source of truth

If a detail conflicts, stop and report it rather than silently inventing a design. Keep status values, API paths, model fields, component names, and task IDs consistent across all documents. Update related documents and tests together when an approved change is made.
