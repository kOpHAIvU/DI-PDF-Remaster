import { faCircleHalfStroke, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';

import { THEMES } from '~/constants/theme';

export const ACCOUNT_THEME_OPTIONS = [
  { value: THEMES.LIGHT, icon: faSun, labelKey: 'theme.light' },
  { value: THEMES.DARK, icon: faMoon, labelKey: 'theme.dark' },
  { value: THEMES.SYSTEM, icon: faCircleHalfStroke, labelKey: 'theme.auto' },
] as const;

export const SHORTCUTS_KEY_LABEL = '?';

/** `?account=password` (from a security notification or email) opens the change-password dialog. */
export const ACCOUNT_PARAM = 'account';
// A URL value, not a secret.
// eslint-disable-next-line sonarjs/no-hardcoded-passwords
export const ACCOUNT_PARAM_PASSWORD = 'password';
