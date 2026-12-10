import type { FolderColor } from '~/services/types';

/** Mirrors `di_pdf_backend/src/module/library/library.constants.ts` and `trash.constants.ts`. */
export const MAX_FOLDER_DEPTH = 2;
/** Files a folder shows under it in the sidebar tree before "View all". */
export const SIDEBAR_FOLDER_FILES = 20;
export const FOLDER_NAME_MAX = 100;
export const TRASH_RETENTION_DAYS = 30;
/** Trash shows the "deleted for good in" column in red from this many days. */
export const TRASH_SOON_DAYS = 3;

/** How long the Undo toast after Move to Trash / Move stays. */
export const UNDO_TOAST_MS = 8000;

/** Search palette. */
export const SUGGEST_DEBOUNCE_MS = 200;
export const SUGGEST_MIN_CHARS = 2;
export const RECENT_SEARCHES_MAX = 5;
export const RECENT_SEARCHES_KEY = 'di-pdf:recent-searches:';

/** Page size of the My documents, Shared with me and Starred lists (12 fills the 2, 3 and 4 column grids). */
export const LIST_PAGE_SIZE = 12;

/** Search result list stops here. */
export const MAX_SEARCH_RESULTS = 1000;

export const MARK_OPEN = '<mark>';
export const MARK_CLOSE = '</mark>';

/** Folder colours as dsys tokens: the primary, three chart colours and muted grey, all readable in light and dark. */
export const FOLDER_COLOR_CLASS: Record<FolderColor, string> = {
  default: 'text-primary',
  teal: 'text-chart-2',
  amber: 'text-chart-3',
  rose: 'text-chart-4',
  grey: 'text-muted-foreground',
};

/** The order of the folder menu's Colour submenu. */
export const FOLDER_COLORS: FolderColor[] = ['default', 'teal', 'amber', 'rose', 'grey'];
