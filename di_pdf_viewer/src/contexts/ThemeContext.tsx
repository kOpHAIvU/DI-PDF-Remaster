'use client';

import { createContext, ReactNode, useContext, useMemo, useSyncExternalStore } from 'react';

import { DEFAULT_THEME, THEMES } from '~/constants/theme';
import { getStoredTheme, getSystemTheme, setStoredTheme, subscribeTheme } from '~/utils/theme';

import { ResolvedTheme, ThemeContextValue } from './types';

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  resolvedTheme: THEMES.LIGHT,
  setTheme: () => undefined,
});

/**
 * Light / dark / system theme backed by localStorage. The `.dark` class itself is set before the first paint by
 * `THEME_INIT_SCRIPT` in the root layout, and kept in sync by `~/utils/theme`; this provider exposes it to React.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore<THEMES>(subscribeTheme, getStoredTheme, () => DEFAULT_THEME);
  const systemTheme = useSyncExternalStore<ResolvedTheme>(subscribeTheme, getSystemTheme, () => THEMES.LIGHT);
  const resolvedTheme: ResolvedTheme = theme === THEMES.SYSTEM ? systemTheme : theme;

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme: setStoredTheme }), [theme, resolvedTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
