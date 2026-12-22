export const SUCCESS_MESSAGE = 'Success';

export const RECENT_DOCUMENTS_CACHE_KEY = 'documents:recent:';

export const UPLOAD_TYPE = 'Default';

export const THUMBNAIL_FIELD = 'thumbnail';

export const PDF_ERROR = {
  NOT_FOUND: 'File id not found',
  OUT_OF_MEMORY: 'Out of memory!',
  /** Upload refused by the API: not a PDF (type or content), or over 1 MB. */
  ONLY_PDF: 'Only PDF files can be uploaded',
  FILE_TOO_LARGE: 'File too large',
} as const;

/** Merge errors the dialog maps to a row or an alert (`di_pdf_backend` `pdf-files.constants.ts`). */
export const MERGE_ERROR = {
  INVALID_RANGE: 'Invalid page range',
  NO_PERMISSION: 'You have no permission',
  NOT_FOUND: 'File id not found',
  // An error message, not a secret: the rule only sees "password".
  // eslint-disable-next-line sonarjs/no-hardcoded-passwords
  PASSWORD_PROTECTED: 'Password-protected PDF',
  DAMAGED: 'Damaged PDF',
  TOO_MANY_PAGES: 'Too many pages',
} as const;

export const MERGE_PLAN_FIELD = 'plan';
export const MERGE_FILES_FIELD = 'files';

/** Password errors from the API (`di_pdf_backend/src/auth/auth.constants.ts`) that the UI maps to messages. */
export const PASSWORD_ERROR = {
  WRONG_CURRENT: 'Current password is incorrect.',
  SAME: 'The new password must be different from the current one.',
  INVALID_RESET_LINK: 'Invalid or expired reset link.',
} as const;

export const USER_CACHE_KEY = {
  PROFILE: 'user:profile',
  INFO: 'user:info:',
  SEARCH: 'user:search:',
} as const;

export const ANNOTATION_RESOURCE_FIELD = 'file';

/** Header that carries our socket id on saves, so the server leaves us out of the broadcast. */
export const SOCKET_ID_HEADER = 'X-Socket-Id';

export const LIBRARY_CACHE_KEY = 'documents:library:';

/** Folder errors from the API (`di_pdf_backend/src/module/library/library.constants.ts`). */
export const FOLDER_ERROR = {
  NAME_TAKEN: 'FOLDER_NAME_TAKEN',
  NAME_INVALID: 'FOLDER_NAME_INVALID',
  CYCLE: 'FOLDER_CYCLE',
  TOO_DEEP: 'FOLDER_TOO_DEEP',
  LIMIT: 'FOLDER_LIMIT',
  NOT_FOUND: 'FOLDER_NOT_FOUND',
} as const;

/** `GET /folders/:id/contents` reads the top of "My documents" with this id. */
export const ROOT_FOLDER_ID = 'root';

/** Socket events on the signed-in user's own room (`di_pdf_backend` `NOTIFICATION_EVENTS`). */
export const NOTIFICATION_EVENTS = {
  NEW: 'notification:new',
  READ: 'notification:read',
  COUNT: 'notification:count',
} as const;

/** `POST /auth/tokens` refusal when 10 tokens are active (`di_pdf_backend` `TOO_MANY_ACCESS_TOKENS_MESSAGE`). */
export const ACCESS_TOKEN_LIMIT_ERROR = 'You can have at most 10 active access tokens. Revoke one first.';
