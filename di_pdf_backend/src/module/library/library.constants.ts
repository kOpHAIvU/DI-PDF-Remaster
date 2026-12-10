/** Mirrors `di_pdf_viewer/src/constants/organize.ts`. */
/** Colours a folder can take; each maps to a dsys token in the viewer (`FOLDER_COLOR_CLASS`). */
export const FOLDER_COLORS = ['default', 'teal', 'amber', 'rose', 'grey'] as const;

export const MAX_FOLDER_DEPTH = 2;
export const FOLDER_NAME_MAX = 100;
export const MAX_FOLDERS_PER_USER = 500;

/** Page size of the My documents, Shared with me and Starred lists (same as Recent). */
export const LIST_PAGE_SIZE = 12;

/** Error messages the folder dialogs match (design spec, section 11). */
export const FOLDER_NAME_TAKEN = 'FOLDER_NAME_TAKEN';
export const FOLDER_NAME_INVALID = 'FOLDER_NAME_INVALID';
export const FOLDER_CYCLE = 'FOLDER_CYCLE';
export const FOLDER_TOO_DEEP = 'FOLDER_TOO_DEEP';
export const FOLDER_LIMIT = 'FOLDER_LIMIT';
export const FOLDER_NOT_FOUND = 'FOLDER_NOT_FOUND';

/** `GET /folders/:id/contents` reads the top level with this id. */
export const ROOT_FOLDER_ID = 'root';

/** Fields of a `PdfFile` every list reads. Share-link tokens are read to know a link exists, never sent. */
export const LIST_FILE_FIELDS = {
  _id: 1,
  fileName: 1,
  fileSize: 1,
  ownerId: 1,
  isPublic: 1,
  sharedWith: 1,
  sharedLink: 1,
  thumbnailPath: 1,
  folderId: 1,
  createdAt: 1,
  updatedAt: 1,
};

/** How long a "Modified" filter value reaches back, in days. */
export const MODIFIED_WINDOW_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '1y': 365 };

/** Mongo duplicate key error code. */
export const DUPLICATE_KEY_CODE = 11000;
