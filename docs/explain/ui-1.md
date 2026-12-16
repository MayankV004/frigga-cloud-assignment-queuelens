# Explain-Back Note: UI-1 Foundation (`feat/ui-1-foundation`)

## 1. How it works

UI-1 replaces the single hard-coded dark navy palette with a two-tier design-token architecture in `client/src/styles/tokens.css`, paired with self-hosted Latin variable fonts (`@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono` loaded via `@font-face` in `fonts.css`), an unbundled head script in `client/index.html`, and a React `ThemeProvider` (`system` / `light` / `dark`). Before React mounts, the inline head script reads `localStorage['ql-theme']` inside `try/catch`, resolves `prefers-color-scheme`, and writes `data-theme`, `data-theme-mode`, `color-scheme`, and `<meta name="color-scheme">` onto `<html>`. Root `App.jsx` wraps the tree with `<MotionConfig reducedMotion="user">` and `<LazyMotion features={domAnimation} strict>`. Shared primitives (`Button`, `IconButton`, `Input`, `Textarea`, `Select`, `FormField`, `Panel`, `TableContainer`–`TableCell`, `Skeleton`, `EmptyState`, `ErrorState`, `InlineAlert`, `ToastProvider`, `ModalDialog`, `ConfirmDialog`), `JobStatusBadge` (driven by a single `JOB_STATUS_MAP` including reserved `cancelled`/`paused` entries), and the shell (`AppShell`, collapsible `Sidebar` with icon rail and focus-managed mobile drawer, sticky `Topbar` with 3-state `ThemeToggle` and accessible `AccountMenu` disclosure) consume only those semantic CSS variables. A dev-only `/__ui` kitchen-sink route (`import.meta.env.DEV`) exposes all primitives live.

## 2. Why this approach over alternatives

- **Semantic tokens + blocking `<head>` script vs. React-only theme state or `filter: invert()`:** Setting `data-theme` synchronously in `index.html` guarantees zero flash of wrong theme before React hydration without needing SSR, while separate light and dark palettes preserve exact WCAG AA contrast on surfaces, borders, and status badges.
- **Native `<dialog>` + `@starting-style` / `allow-discrete` vs. Radix/Headless UI:** Honors the earlier ADR keeping native HTML `<dialog>` (`showModal()` top-layer focus trapping and Escape handling) and `<select>` while still providing smooth open animations and instant fallback where unsupported.
- **Explicit Latin `@font-face` rules + Vite `preloadPrimaryFontPlugin` vs. full `@fontsource-variable` CSS imports:** Prevents shipping unused Cyrillic/Greek/Vietnamese `.woff2` subsets into `client/dist/assets/` and preloads only the primary `Inter Variable` font without external CDN calls.

## 3. What can go wrong

- **Hard-coded temporary aliases:** Unrestyled UI-2/UI-3 pages (`DashboardPage`, `DLQPage`, `LoginPage`, `RegisterPage`) still reference legacy `--focus`/`--primary`/`--success`/`--warning` variables mapped as temporary aliases in `tokens.css`; those aliases should be removed once UI-2 and UI-3 complete.
- **Standalone unit tests vs. `LazyMotion strict`:** Components using `m.*` directly (like `AppShell`) must be rendered inside `<LazyMotion features={domAnimation}>`; keeping hover/press/dialog/toast motion in pure CSS keeps UI-1 primitive unit tests lightweight.
- **`eslint-plugin-react-refresh` and `m.*` syntax:** `no-unused-vars` flags lowercase `<m.div>` unless aliased (`const MotionDiv = m.div`) or matched by `varsIgnorePattern`.

## 4. Three interviewer questions & answers

1. **How do you prevent a dark-to-light theme flash on reload in a client-rendered Vite SPA?**  
   A tiny synchronous inline `<script>` inside `<head>` in `index.html` runs before stylesheets render or React hydrates, reads `localStorage` inside `try/catch`, resolves `system` via `matchMedia('(prefers-color-scheme: dark)')`, and sets `data-theme` and `color-scheme` directly on `<html>`.
2. **How did you keep bundle weight controlled while adding `motion` and variable fonts?**  
   We use `<LazyMotion features={domAnimation} strict>` + `m.*` instead of full `motion.*`, import only the Latin variable `.woff2` subsets in `fonts.css`, preload solely `Inter Variable` via Vite's `transformIndexHtml` hook, and guard `/__ui` with `import.meta.env.DEV` so it tree-shakes out of production builds.
3. **Why use a single `JOB_STATUS_MAP` instead of per-component `switch` statements?**  
   Centralizing labels, icons, badge classes, pulse/spin flags, and semantic token bindings in one frozen map ensures color is always paired with an icon and text label, and makes supporting future statuses like `cancelled` or `paused` a single-line addition.
