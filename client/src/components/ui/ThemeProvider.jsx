import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyThemeToDom,
  getSystemTheme,
  readStoredThemeMode,
  resolveTheme,
  THEME_MODES,
  THEME_STORAGE_KEY,
  ThemeContext,
  writeStoredThemeMode,
} from '../../lib/themeContext.js';

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(() => readStoredThemeMode());
  const [systemTheme, setSystemTheme] = useState(() => getSystemTheme());
  const switchTimerRef = useRef(null);

  const resolvedTheme = resolveTheme(mode, systemTheme);

  useEffect(() => {
    applyThemeToDom(mode, resolvedTheme);
  }, [mode, resolvedTheme]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return undefined;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (event) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };

    media.addEventListener('change', handleMediaChange);
    return () => media.removeEventListener('change', handleMediaChange);
  }, []);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        setModeState(readStoredThemeMode());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) {
        window.clearTimeout(switchTimerRef.current);
      }
    };
  }, []);

  const setMode = useCallback((nextMode) => {
    if (!THEME_MODES.includes(nextMode)) {
      return;
    }

    const root = document.documentElement;
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReducedMotion) {
      root.dataset.themeSwitching = 'true';
      if (switchTimerRef.current) {
        window.clearTimeout(switchTimerRef.current);
      }
      switchTimerRef.current = window.setTimeout(() => {
        delete root.dataset.themeSwitching;
      }, 180);
    }

    writeStoredThemeMode(nextMode);
    setModeState(nextMode);
  }, []);

  return (
    <ThemeContext.Provider value={{ mode, resolvedTheme, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}
