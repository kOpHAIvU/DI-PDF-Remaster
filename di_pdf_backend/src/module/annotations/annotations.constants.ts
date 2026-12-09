/** Ops one `PUT /annotations/:pdfId/batch` may carry. The viewer sends what changed in 10 s, a handful at most. */
export const MAX_BATCH_OPS = 200;

export const ANNOTATION_ID_MAX_LENGTH = 128;

/** Largest image a stamp or signature may upload (decision: `MAX_STAMP_IMAGE_BYTES`). */
export const MAX_STAMP_IMAGE_BYTES = 2_000_000;

/** Multipart field of `POST /annotations/:pdfId/resources`. */
export const RESOURCE_FIELD = 'file';

/** S3 folder of annotation resources: `annotation-resources/<sha256>`, shared by every file. */
export const RESOURCE_PREFIX = 'annotation-resources/';

export const SHA256_PATTERN = /^[0-9a-f]{64}$/;

/** Socket event the server sends to a file's room after a saved batch. */
export const ANNOTATIONS_CHANGED_EVENT = 'annotations:changed';

export const INVALID_OP = 'Each op needs an annotation (upsert) or an annotationId (delete)';
export const RESOURCE_NOT_FOUND = 'Resource not found';
export const NO_RESOURCE_UPLOADED = 'No file uploaded';

/** Header the viewer sends its socket id in, so its own saves aren't echoed back to it. */
export const SOCKET_ID_HEADER = 'x-socket-id';

/** Multer options for `POST /annotations/:pdfId/resources`: in memory, one image (413 above the limit). */
export const RESOURCE_UPLOAD_OPTIONS = { limits: { fileSize: MAX_STAMP_IMAGE_BYTES, files: 1 } };

/** Mongo's duplicate-key error: an insert raced another for the same `(pdfId, annotationId)`. */
export const DUPLICATE_KEY = 11000;
