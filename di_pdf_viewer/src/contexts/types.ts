import { THEMES } from '~/constants/theme';

/** The theme actually on screen: `system` resolved against the OS setting. */
export type ResolvedTheme = THEMES.LIGHT | THEMES.DARK;

export interface ThemeContextValue {
  /** The user's choice, including `system`. */
  theme: THEMES;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: THEMES) => void;
}
