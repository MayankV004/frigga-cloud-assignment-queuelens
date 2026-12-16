# Explain-Back Note: UI-2 App Pages (`feat/ui-2-app-pages`)

## 1. How it works

UI-2 applies the UI-1 token, typography, and `LazyMotion` foundation to every authenticated application screen (`DashboardPage`, `JobsPage`, `JobDetailsPage`, `DLQPage`, and `CreateJobDialog`) without modifying API contracts, TanStack Query keys, or polling intervals. `StatCard` pulls status icon, foreground, and accent-border tokens solely from `JOB_STATUS_MAP`, pairing large tabular `AnimatedNumber` values with subtle hover elevation. `DashboardPage` shows a proportional completed/dead bar and renders `"No finished jobs yet"` when `successRate === null`. `JobFilters` upgrades status selection to a segmented button group while retaining native `<Select>` controls for type, priority, and allowlisted sort. `JobTable`, `JobCard`, `DLQPage`, and `EventTimeline` render `RelativeTime` (`<time title={absolute}>`), sticky table headers, mobile card stacks below `640 px`, and polling-safe `<AnimatePresence initial={false}>` list enter/exit animations keyed on `job.id` or `event.id`. `PayloadViewer` and `ResultViewer` add one-click JSON copy controls while keeping sensitive-key redaction, and `CreateJobDialog` wires UI-1 controls with `aria-describedby` associations.

## 2. Why this approach over alternatives

- **Keyed `AnimatePresence initial={false}` + value-diffed `AnimatedNumber` vs. mounting animations on refetch:** Polling occurs every 3–5 seconds; resetting row animations or number counters on identical refetches creates distracting flicker. Keying rows by stable `job.id` / `event.id` and checking `prevValueRef.current === numericValue` ensures motion fires strictly when rows enter/exit or counts actually change.
- **Non-blocking `RefetchIndicator` pill vs. full-area loading spinners:** Full-container skeletons during background polls cause layout jump and drop keyboard focus; keeping existing data mounted while displaying a compact status pill preserves scroll position and interaction flow.
- **Segmented status group + native `<Select>` for sort/type/priority vs. custom select popovers:** Keeps status scanning instant with one click while retaining accessible native platform dropdown behavior and URL query synchronization.

## 3. What can go wrong

- **Relative timestamp staleness on long-idle pages:** `RelativeTime` computes relative distance on render; while polling (`3–5s`) keeps active pages fresh automatically, completed/idle pages do not re-render every second unless triggered by user action or window focus.
- **Chunk size growth:** Importing `animate` alongside `domAnimation` pushed the single client bundle slightly past Vite's 500 kB warning (`510.24 kB`); lazy-loading the public landing route (`/`) and route splits in UI-3/UI-4 will bring initial bundles down.

## 4. Three interviewer questions & answers

1. **How do you prevent polling refetches from replaying row and counter animations every 5 seconds?**  
   List wrappers use `<AnimatePresence initial={false}>` with stable `key={job.id}` / `key={event.id}` elements, so React reconciles unchanged rows in place without re-running `initial`. `AnimatedNumber` stores `prevValueRef.current` and skips `animate()` completely unless the numeric prop changed.
2. **Why display relative timestamps in the table while keeping absolute timestamps in `title`?**  
   Relative times (`"4m ago"`, `"just now"`) let operators scan freshness at a glance in dense ~44 px rows, while semantic `<time dateTime=... title={absolute}>` keeps exact UTC/local precision one hover or screen-reader inspection away.
3. **Why keep `Status` as a segmented control and `Sort` as a native `<select>`?**  
   Five mutually exclusive statuses (`All`, `Queued`, `Active`, `Completed`, `Dead`) fit horizontally with single-click visibility, whereas sort options and job-type enums map cleanly to compact native `<Select>` dropdowns without custom ARIA listbox overhead.
