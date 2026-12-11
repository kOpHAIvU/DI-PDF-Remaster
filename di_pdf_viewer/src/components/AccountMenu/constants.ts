import { faCircleHalfStroke, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';

import { THEMES } from '~/constants/theme';

/** The theme toggle in the account menu (spec 6.4): "Auto" follows the system. */
export const ACCOUNT_THEME_OPTIONS = [
  { value: THEMES.LIGHT, icon: faSun, labelKey: 'theme.light' },
  { value: THEMES.DARK, icon: faMoon, labelKey: 'theme.dark' },
  { value: THEMES.SYSTEM, icon: faCircleHalfStroke, labelKey: 'theme.auto' },
] as const;

/** Keyboard key that opens the shortcuts dialog, shown next to the menu item. */
export const SHORTCUTS_KEY_LABEL = '?';

/** `?account=password` (from a security notification or email) opens the change-password dialog. */
export const ACCOUNT_PARAM = 'account';
// A URL value, not a secret.
// eslint-disable-next-line sonarjs/no-hardcoded-passwords
export const ACCOUNT_PARAM_PASSWORD = 'password';
