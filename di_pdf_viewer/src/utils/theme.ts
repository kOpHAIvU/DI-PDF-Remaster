import { DARK_CLASS, DARK_MEDIA_QUERY, DEFAULT_THEME, THEME_STORAGE_KEY, THEMES } from '~/constants/theme';
import { ResolvedTheme } from '~/contexts/types';

const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

export const isTheme = (value: string | null | undefined): value is THEMES =>
  Object.values(THEMES).includes(value as THEMES);

/** Stored choice → follow the OS. */
export const getStoredTheme = (): THEMES => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
};

export const getSystemTheme = (): ResolvedTheme =>
  window.matchMedia(DARK_MEDIA_QUERY).matches ? THEMES.DARK : THEMES.LIGHT;

export const resolveTheme = (theme: THEMES): ResolvedTheme => (theme === THEMES.SYSTEM ? getSystemTheme() : theme);

/** Toggles the dsys `.dark` class and the native color scheme (scrollbars, form controls) on <html>. */
export const applyTheme = (resolved: ResolvedTheme): void => {
  const root = document.documentElement;
  root.classList.toggle(DARK_CLASS, resolved === THEMES.DARK);
  root.style.colorScheme = resolved;
};

export const setStoredTheme = (theme: THEMES): void => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the theme still switches for this page.
  }
  applyTheme(resolveTheme(theme));
  notify();
};

/**
 * `useSyncExternalStore` subscription: fires on an in-app change, an OS theme change,
 * and a change made in another tab. The document class is re-applied before React re-renders.
 */
export const subscribeTheme = (listener: () => void): (() => void) => {
  const media = window.matchMedia(DARK_MEDIA_QUERY);
  const sync = () => {
    applyTheme(resolveTheme(getStoredTheme()));
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) sync();
  };

  listeners.add(listener);
  media.addEventListener('change', sync);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener('change', sync);
    window.removeEventListener('storage', onStorage);
  };
};
