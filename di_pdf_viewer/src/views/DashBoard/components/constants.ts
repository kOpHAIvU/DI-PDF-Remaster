import { faCrown, faEye, faPen } from '@fortawesome/free-solid-svg-icons';

import { ACCESS } from '~/services/types';

import { AccessBadgeStyle, DocumentView } from './types';

export const SKELETON_ROWS = 5;

/** Skeleton cards while the first grid page loads. */
export const SKELETON_CARDS = 8;

/** Where the chosen grid/list view is remembered on this browser. */
export const VIEW_STORAGE_KEY = 'dashboard.view';

export const DEFAULT_VIEW: DocumentView = 'grid';

export const DOCUMENT_VIEWS: readonly DocumentView[] = ['grid', 'list'];

/** People shown in the sharing avatar stack. Mirrors `SHARING_PREVIEW_COUNT` in the backend. */
export const SHARING_AVATARS = 3;

export const ACCESS_BADGE: Record<ACCESS.OWNER | ACCESS.EDIT | ACCESS.VIEW, AccessBadgeStyle> = {
  [ACCESS.OWNER]: { icon: faCrown, variant: 'default', labelKey: 'dashboard.access.owner' },
  [ACCESS.EDIT]: { icon: faPen, variant: 'secondary', labelKey: 'dashboard.access.edit' },
  [ACCESS.VIEW]: { icon: faEye, variant: 'outline', labelKey: 'dashboard.access.view' },
};
