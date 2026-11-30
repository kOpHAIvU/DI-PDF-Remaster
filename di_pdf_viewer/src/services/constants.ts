export const SUCCESS_MESSAGE = 'Success';

export const RECENT_DOCUMENTS_CACHE_KEY = 'documents:recent:';

export const UPLOAD_TYPE = 'Default';

export const PDF_ERROR = {
  NOT_FOUND: 'File id not found',
  OUT_OF_MEMORY: 'Out of memory!',
  /** Upload refused by the API: not a PDF (type or content), or over 20 MB. */
  ONLY_PDF: 'Only PDF files can be uploaded',
  FILE_TOO_LARGE: 'File too large',
} as const;

export const USER_CACHE_KEY = {
  PROFILE: 'user:profile',
  INFO: 'user:info:',
  SEARCH: 'user:search:',
} as const;
