export const FILE_NOT_FOUND = 'File id not found';

export const NO_PERMISSION = 'You have no permission';

export const SHARED_NOT_FOUND = 'Shared not found';

export const MAKE_PUBLIC_FIRST = 'Make the file public before sharing it';

/** How long a presigned S3 download URL is valid. The viewer fetches the PDF right after `GET /pdf-files/:id`. */
export const PRESIGNED_URL_TTL_SECONDS = 600;

/** How long the shared URL is cached in Redis; shorter than its validity so a cached URL is never stale. */
export const PRESIGNED_URL_CACHE_SECONDS = 540;
