export const FILE_NOT_FOUND = 'File id not found';

export const NO_PERMISSION = 'You have no permission';

export const SHARED_NOT_FOUND = 'Shared not found';

export const MAKE_PUBLIC_FIRST = 'Make the file public before sharing it';

/** How long a presigned S3 download URL is valid. The viewer fetches the PDF right after `GET /pdf-files/:id`. */
export const PRESIGNED_URL_TTL_SECONDS = 600;

/** How long the shared URL is cached in Redis; shorter than its validity so a cached URL is never stale. */
export const PRESIGNED_URL_CACHE_SECONDS = 540;

/**
 * Largest PDF the API accepts: 1 MB in decimal units, like the storage bar. Mirrors `MAX_UPLOAD_SIZE` in
 * `di_pdf_viewer/src/utils/file.ts`.
 */
export const MAX_UPLOAD_SIZE_BYTES = 1_000_000;

/** Storage each user may fill with uploads (5 MB, decimal), so five 1 MB files fit exactly. */
export const STORAGE_LIMIT_BYTES = 5_000_000;

/** Multipart field names of `POST /pdf-files/upload`. */
export const PDF_FIELD = 'file';
export const THUMBNAIL_FIELD = 'thumbnail';

/** Largest first-page preview the API stores. Previews are not counted in `usedStorage`. */
export const MAX_THUMBNAIL_SIZE_BYTES = 100_000;

/** Accepted preview types and the file extension each is stored with. */
export const THUMBNAIL_EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

/** S3 folder of the previews: `thumbnails/<fileId>.<ext>`. */
export const THUMBNAIL_PREFIX = 'thumbnails/';

export const INVALID_THUMBNAIL = 'The preview must be a WebP or JPEG image of at most 100 KB';

export const PDF_MIME_TYPE = 'application/pdf';

/** Every PDF file starts with these bytes, whatever type the client claims. */
export const PDF_SIGNATURE = '%PDF-';

export const NO_FILE_UPLOADED = 'No file was uploaded';

export const ONLY_PDF_ALLOWED = 'Only PDF files can be uploaded';

/** Message Nest gives Multer's `LIMIT_FILE_SIZE` error (413). The viewer matches it. */
export const FILE_TOO_LARGE = 'File too large';

/** Kept as-is: the viewer matches it (`PDF_ERROR.OUT_OF_MEMORY`). */
export const OUT_OF_STORAGE = 'Out of memory!';

export const USER_NOT_FOUND = 'User not found!';

/** Merge PDF (docs/design/merge-pdf-spec.md): files per merge, and pages in the result. */
export const MERGE_MIN_FILES = 2;
export const MERGE_MAX_FILES = 10;
export const MERGE_MAX_PAGES = 500;

/** Multipart fields of `POST /pdf-files/merge`: the JSON plan, and the files from the computer it names by index. */
export const MERGE_PLAN_FIELD = 'plan';
export const MERGE_FILES_FIELD = 'files';

/** Longest name a merged file may get, as rename allows. */
export const MERGE_NAME_MAX_LENGTH = 255;

export const INVALID_MERGE_PLAN = 'Invalid merge plan';
export const INVALID_PAGE_RANGE = 'Invalid page range';
export const TOO_MANY_PAGES = 'Too many pages';
/** 422s the viewer matches to name the file (`MERGE_ERROR`). */
export const PASSWORD_PROTECTED_PDF = 'Password-protected PDF';
export const DAMAGED_PDF = 'Damaged PDF';

/** HTTP status for a PDF that can't be read (encrypted or damaged). */
export const UNPROCESSABLE_STATUS = 422;
