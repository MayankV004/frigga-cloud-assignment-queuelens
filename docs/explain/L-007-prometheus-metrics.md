# Explain-Back Note: Prometheus Worker Metrics (`L-007`)

## 1. How It Works

QueueLens instruments its separate worker process (`server/src/workers/worker.js`) using an isolated `prom-client` `Registry` (`server/src/metrics/workerMetrics.js`) served over a dedicated loopback HTTP server (`server/src/metrics/metricsServer.js`, default `127.0.0.1:9101` `[DEFAULT ASSUMED]`). The public Express API (`app.js`, port `5000`) never mounts `/metrics`. Requests to the internal metrics server require `Authorization: Bearer <METRICS_AUTH_TOKEN>` verified via `crypto.timingSafeEqual` on SHA-256 digests (`401` on missing/invalid tokens).

Six instruments are exposed:
- `queuelens_job_claim_duration_seconds` (Histogram: `outcome`, `worker_id`)
- `queuelens_job_handler_duration_seconds` (Histogram: `type`, `outcome`, `worker_id`)
- `queuelens_job_retries_total` (Counter: `type`, `worker_id`)
- `queuelens_job_dlq_total` (Counter: `type`, `outcome`, `worker_id`)
- `queuelens_lease_recoveries_total` (Counter: `outcome`, `worker_id`)
- `queuelens_queue_depth` (Gauge: `status`), evaluated on scrape via MongoDB `db.command({ count: 'jobs', query: { status } })` (`COUNT_SCAN` on `status_1_priority_-1_createdAt_1_runAt_1`, `totalDocsExamined: 0`).

All worker IDs are mapped deterministically via FNV-1a into 8 fixed buckets (`bucket-0`..`bucket-7`), and `assertMetricLabelCompliance` forbids high-cardinality IDs (`jobId`, `userId`, `lockToken`). Counters increment only after MongoDB transitions commit so `WriteConflict` transaction retries never double-count. An optional `docker compose --profile observability up -d` stack (`observability/`) provisions Prometheus (`:9090`) and Grafana (`:3001`, 12-panel `QueueLens — Worker & Queue Telemetry` dashboard) scraping `/metrics` with the bearer token from `.env`.

## 2. Why This Design Over Alternatives

- **Worker's own internal port + bearer token vs. sharing `/metrics` on Express API:** The API and worker are separate OS processes with separate memory. Exposing metrics directly on the worker avoids inter-process IPC complexity and keeps `/metrics` off the public Express port `5000`.
- **Per-status `COUNT_SCAN` vs. `$group` aggregation on scrape:** `aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])` scans every job document/key across the collection, whereas `count` per allowlisted status executes covered `COUNT_SCAN` queries with zero document reads (`totalDocsExamined: 0`).

## 3. What Can Go Wrong

- **Misconfigured `METRICS_AUTH_TOKEN`:** `env.js` fails closed (`parseEnv` throws) if `METRICS_ENABLED=true` without a token of at least 16 characters.
- **Unbounded Prometheus label cardinality:** Prevented by allowlisting only `type`, `status`, `outcome`, and 8 `worker_id` buckets (`bucketWorkerId`), verified continuously by unit and integration tests.

## 4. Interview Q&A

**Q1: Why isn't `/metrics` mounted on the main Express server?**  
Because QueueLens runs the worker in a separate Node process—the Express API cannot read the worker's in-memory `prom-client` counters or histograms without IPC/Pushgateway, and keeping `/metrics` on a loopback-only bearer-protected port prevents accidental public exposure.

**Q2: How do you ensure `queuelens_queue_depth` doesn't scan the entire `jobs` collection on every Prometheus scrape?**  
On scrape, `collect()` queries the four allowlisted statuses via MongoDB's `count` command (`{ count: 'jobs', query: { status } }`), which uses the existing compound index `status_1_priority_-1_createdAt_1_runAt_1` via `COUNT_SCAN` with `totalDocsExamined: 0`.

**Q3: Why bucket `worker_id` instead of putting `hostname-pid` directly in the label?**  
Container restarts or worker process respawns generate new PIDs/pod names, creating orphaned Prometheus time series forever. Hashing `workerId` into `bucket-0`..`bucket-7` preserves per-slot distribution while strictly capping series cardinality.
