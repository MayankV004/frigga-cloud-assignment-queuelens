# Explain-Back Note: UI-4 Audit & Polish (`feat/ui-4-audit-polish`)

## 1. How it works

UI-4 validates accessibility, motion compliance, CSP-safe theming, bundle footprint, and visual fidelity across the full QueueLens UI without altering backend behavior. Running Playwright tests against the compiled production Express server caught two real defects: (1) Helmet's strict `Content-Security-Policy: script-src 'self'` blocked the inline `<script>` in `client/index.html`, which we fixed cleanly on the frontend by moving it to a blocking same-origin script `client/public/theme-init.js` (`<script src="/theme-init.js">`); (2) `motion` opacity animations and `ModalDialog` using `<h1>` created a running WAAPI animation under reduced-motion emulation and a duplicate `<h1>` on pages with dialogs, fixed via `useReducedMotion()` guards (`initial={false}`, `duration: 0`), a comprehensive CSS `prefers-reduced-motion: reduce` rule, and changing `ModalDialog`'s title to `<h2>`. Route-level `React.lazy()` code splitting trimmed the entry chunk from `521.95 kB` to `417.05 kB` (`136.14 kB` gzip). `verifyContrast.mjs` verifies all 35 token pairs across 4 theme variants (Console Light/Dark + Warm Paper Landing/Auth Light/Dark), Playwright tests verify pre-hydration theming, reduced motion, `360 px` overflow across all 8 routes, landing CTAs, and keyboard navigation, `captureScreenshots.mjs` captures 24 Light/Dark × 360/1440 screenshots + checks 768/1024px, and Lighthouse verifies `99–100` Performance, `100` Accessibility, and `96–100` Best Practices.

## 2. Why this approach over alternatives

- **External blocking `/theme-init.js` vs. loosening Express Helmet CSP:** Relaxing `script-src 'unsafe-inline'` weakens XSS defense and violates the UI-only constraint; a small same-origin `<script src="/theme-init.js">` preserves strict CSP while remaining render-blocking before first paint.
- **Route-level `React.lazy()` vs. manual Rolldown vendor chunks:** Splitting all page components keeps the core entry chunk cleanly below `500 kB` (`417.26 kB`) and defers dashboard/details/DLQ code away from public `/` landing visitors without fragile manual chunk tuning.
- **Automated token contrast & screenshot scripts vs. manual DevTools spot-checks:** Running deterministic scripts (`verifyContrast.mjs`, `captureScreenshots.mjs`) catches contrast regressions, duplicate headings, and narrow-viewport overflows repeatably in seconds.

## 3. What can go wrong

- **`GET /api/auth/me` `401` console log on unauthenticated routes:** On `/` and `/login`, probing `/api/auth/me` returns HTTP `401`, lowering Lighthouse Best Practices from `100` to `96` (`errors-in-console`); avoiding that without server changes would require skipping initial auth checks or altering auth endpoints (explicitly out of scope).
- **Network latency on `/theme-init.js`:** Unlike inline `<script>`, `/theme-init.js` makes one tiny same-origin HTTP request (`945 B`) before first paint; HTTP caching or same-origin `localhost` keeps it synchronous without FOUC.

## 4. Three interviewer questions & answers

1. **Why did your pre-hydration Playwright test catch a flash bug that Vite dev mode didn't show?**  
   In development Vite didn't go through Express's `helmet()` middleware. In production `helmet()` sends `Content-Security-Policy: script-src 'self'`, which blocked the inline `<script>` in `index.html`. Moving the bootstrap to same-origin blocking `/theme-init.js` satisfied strict CSP without modifying server security headers.
2. **Why did `document.getAnimations()` still report a running animation under `prefers-reduced-motion: reduce` at first?**  
   `MotionConfig reducedMotion="user"` disables spatial transform/layout animations while still running WAAPI `opacity` fades (`180 ms`). Gating `initial={false}` and `duration: 0` with `useReducedMotion()` eliminated running WAAPI animations completely.
3. **How did you bring the main bundle back under Vite's `500 kB` warning after adding `motion` and variable fonts?**  
   We switched all route pages (`LandingPage`, `LoginPage`, `RegisterPage`, `DashboardPage`, `JobsPage`, `JobDetailsPage`, `DLQPage`, `NotFoundPage`) to `React.lazy()` inside `<Suspense>`, reducing the entry JS chunk from `521.95 kB` to `417.05 kB` (`136.14 kB` gzip).
