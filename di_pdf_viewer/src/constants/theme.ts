import { faCircleHalfStroke, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';

export enum THEMES {
  LIGHT = 'light',
  DARK = 'dark',
  SYSTEM = 'system',
}

export const THEME_OPTIONS = [
  { value: THEMES.LIGHT, icon: faSun, labelKey: 'theme.light' },
  { value: THEMES.DARK, icon: faMoon, labelKey: 'theme.dark' },
  { value: THEMES.SYSTEM, icon: faCircleHalfStroke, labelKey: 'theme.system' },
] as const;

export const DEFAULT_THEME = THEMES.SYSTEM;

export const THEME_STORAGE_KEY = 'app_theme';

/** dsys switches its tokens to the dark set under this class (dsys/styles/tokens.css). */
export const DARK_CLASS = 'dark';

export const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

/**
 * Runs in <head> before the first paint, so a dark page never flashes light while React loads.
 * Mirrors `getStoredTheme` + `resolveTheme` + `applyTheme` in `~/utils/theme`.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t!=='${THEMES.LIGHT}'&&t!=='${THEMES.DARK}')t=window.matchMedia('${DARK_MEDIA_QUERY}').matches?'${THEMES.DARK}':'${THEMES.LIGHT}';var d=document.documentElement;d.classList.toggle('${DARK_CLASS}',t==='${THEMES.DARK}');d.style.colorScheme=t;}catch(e){}})();`;
