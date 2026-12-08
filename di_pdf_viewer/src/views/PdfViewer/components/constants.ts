import { faArrowsLeftRight, faExpand } from '@fortawesome/free-solid-svg-icons';

import { FitMode } from '../types';

/** Fit items at the top of the zoom menu (spec 6.3). */
export const FIT_MODE_OPTIONS: readonly { value: FitMode; icon: typeof faExpand; labelKey: string }[] = [
  { value: 'fitWidth', icon: faArrowsLeftRight, labelKey: 'viewer.fitWidth' },
  { value: 'fitPage', icon: faExpand, labelKey: 'viewer.fitPage' },
];

/** Keyboard shortcut shown in the "Save now" tooltip, after the Ctrl / ⌘ label. */
export const SAVE_SHORTCUT_KEY = 'S';
