# Explain-Back Note: UI-3 Auth & Landing (`feat/ui-3-auth-landing`)

## 1. How it works

UI-3 adds a lazy-loaded public landing route (`/`), redesigns `/login` and `/register` around `AuthLayout`, replaces the catch-all redirect with `NotFoundPage` (`*`), and updates static meta/OG tags and `client/public/favicon.svg`. `SITE_CONFIG` (`client/src/lib/siteConfig.js`) centralizes the product name, description, tech stack summary, and GitHub link so landing and auth pages never duplicate or drift copy. `LifecycleSimulation` renders a deterministic 3-step client-side simulation explicitly badged `"Simulation"`, cycling through completion, retry (`1/3 -> 2/3`), and DLQ exhaustion (`3/3 -> dead`). It pauses automatically via `IntersectionObserver` when scrolled off-screen, via `visibilitychange` when the tab is hidden, via manual Play/Pause controls, and freezes on the final frame under `prefers-reduced-motion: reduce`. Authenticated users visiting `/` see `"Open dashboard"` instead of `"Sign in"` / `"Get started"`. `AuthLayout` renders a centered panel below `1024 px` and a split form + simulation layout at `>= 1024 px` without altering validation or cookie auth behavior.

## 2. Why this approach over alternatives

- **Code-split `lazy(() => import('../features/landing/LandingPage.jsx'))` vs. static import:** Authenticated operators opening `/dashboard` or `/jobs` skip downloading landing-only marketing copy and sections in the initial entry bundle (`LandingPage-*.js` emits as its own `15.46 kB` / `4.40 kB` gzip chunk).
- **Deterministic 3-frame state array + `IntersectionObserver`/`visibilitychange` vs. unguarded timers or synthetic backend polling:** Avoids hitting `/api` from public pages, keeps landing claims strictly factual to real QueueLens capabilities, and eliminates background CPU work on hidden tabs or off-screen sections.
- **Standalone fallback in `useTheme()` vs. mandatory provider throw:** Lets isolated unit tests (such as `LoginPage.test.jsx`) render auth/page components cleanly while still preserving full `ThemeProvider` synchronization inside `App`.

## 3. What can go wrong

- **`IntersectionObserver` in JSDOM test environments:** Framer Motion `whileInView` features access `IntersectionObserver` on mount; guarding `typeof IntersectionObserver === 'undefined'` in `RevealBlock` and stubbing it in `client/src/test/setup.js` prevents test-runtime crashes.
- **Main chunk > 500 kB warning:** Even with `LandingPage` split out, the core app bundle is `521.95 kB` (`161.13 kB` gzip); in UI-4 we will report the complete bundle profile and inspect further route/vendor splitting if helpful.

## 4. Three interviewer questions & answers

1. **How does the landing hero simulation respect battery, off-screen visibility, and `prefers-reduced-motion`?**  
   It subscribes to `IntersectionObserver` (pauses when off-screen) and `document.visibilitychange` (pauses when backgrounded), exposes an explicit Pause/Play button, and checks `useReducedMotion()` so reduced-motion users immediately see the static final frame without intervals.
2. **Why keep `/` accessible to signed-in users instead of auto-redirecting `/` to `/dashboard`?**  
   Product links, documentation, and bookmarks pointing to `/` still resolve reliably for logged-in operators while dynamically switching the primary navigation CTA to `"Open dashboard"`.
3. **How do you guarantee no fabricated metrics or unbuilt features slip onto the landing page?**  
   Every step and capability card maps 1-to-1 to implemented files (priority/FIFO claim query, `runAt`, exponential backoff, `requestFingerprint` idempotency, DLQ Gen `N+1`, lease heartbeats, `createdBy` scoping, and worker `/metrics`), with the hero board explicitly labeled `"Simulation"`.
