import { useContext } from 'react';
import {
  applyThemeToDom,
  getSystemTheme,
  readStoredThemeMode,
  resolveTheme,
  ThemeContext,
  writeStoredThemeMode,
} from '../lib/themeContext.js';

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (ctx) {
    return ctx;
  }

  // Fallback for isolated component tests rendered outside ThemeProvider.
  const mode = readStoredThemeMode();
  const resolvedTheme = resolveTheme(mode, getSystemTheme());
  return {
    mode,
    resolvedTheme,
    setMode: (nextMode) => {
      writeStoredThemeMode(nextMode);
      applyThemeToDom(nextMode, resolveTheme(nextMode, getSystemTheme()));
    },
  };
}
