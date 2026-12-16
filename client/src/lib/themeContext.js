import { createContext } from 'react';

export const THEME_STORAGE_KEY = 'ql-theme';
export const THEME_MODES = Object.freeze(['system', 'light', 'dark']);

export const ThemeContext = createContext(null);

export function readStoredThemeMode() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage access errors (private browsing / sandboxed cookies).
  }
  return 'system';
}

export function writeStoredThemeMode(mode) {
  try {
    if (mode === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage access errors.
  }
}

export function getSystemTheme() {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
  } catch {
    // Fallback to light if matchMedia unavailable.
  }
  return 'light';
}

export function resolveTheme(mode, systemTheme = getSystemTheme()) {
  if (mode === 'light' || mode === 'dark') {
    return mode;
  }
  return systemTheme === 'dark' ? 'dark' : 'light';
}

export function applyThemeToDom(mode, resolved) {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themeMode = mode;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', mode === 'system' ? 'light dark' : mode);
  }
}
