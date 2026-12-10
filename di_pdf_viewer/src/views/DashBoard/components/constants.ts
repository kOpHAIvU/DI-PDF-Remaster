import { faCrown, faEye, faPen } from '@fortawesome/free-solid-svg-icons';

import { ACCESS, ListSort, ModifiedWindow, OwnerFilter } from '~/services/types';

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

/** Sort options of the My documents, Shared with me and Starred toolbars. */
export const LIST_SORT_OPTIONS: { value: ListSort; labelKey: string }[] = [
  { value: 'name', labelKey: 'sort.name' },
  { value: 'opened', labelKey: 'sort.opened' },
  { value: 'modified', labelKey: 'sort.modified' },
  { value: 'size', labelKey: 'sort.size' },
  { value: 'added', labelKey: 'sort.added' },
];

export const MODIFIED_OPTIONS: { value: ModifiedWindow; labelKey: string }[] = [
  { value: '7d', labelKey: 'filters.last7Days' },
  { value: '30d', labelKey: 'filters.last30Days' },
  { value: '1y', labelKey: 'filters.lastYear' },
];

export const OWNER_OPTIONS: { value: OwnerFilter; labelKey: string }[] = [
  { value: 'me', labelKey: 'filters.ownedByMe' },
  { value: 'others', labelKey: 'filters.sharedWithMe' },
];

/** Folder skeletons while My documents loads. */
export const SKELETON_FOLDERS = 3;
