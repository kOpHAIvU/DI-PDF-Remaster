import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

import {
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_UPLOAD_SIZE_BYTES,
  ONLY_PDF_ALLOWED,
  PDF_FIELD,
  PDF_MIME_TYPE,
  PDF_SIGNATURE,
  THUMBNAIL_EXTENSIONS,
  THUMBNAIL_FIELD,
} from './pdf-files.constants';

/** Multipart fields of `POST /pdf-files/upload`: one PDF and an optional first-page preview. */
export const PDF_UPLOAD_FIELDS = [
  { name: PDF_FIELD, maxCount: 1 },
  { name: THUMBNAIL_FIELD, maxCount: 1 },
];

/**
 * Multer options for `POST /pdf-files/upload`: kept in memory, one PDF of at most 1 MB (413 above that) and an
 * optional preview. A preview of another type is dropped instead of failing the upload.
 */
export const PDF_UPLOAD_OPTIONS: MulterOptions = {
  limits: { fileSize: MAX_UPLOAD_SIZE_BYTES, files: PDF_UPLOAD_FIELDS.length },
  fileFilter: (_req, file, callback) => {
    if (file.fieldname === THUMBNAIL_FIELD) callback(null, file.mimetype in THUMBNAIL_EXTENSIONS);
    else if (file.mimetype === PDF_MIME_TYPE) callback(null, true);
    else callback(new BadRequestException(ONLY_PDF_ALLOWED), false);
  },
};

/** Multer options for `PUT /pdf-files/:id/thumbnail`. The type and bytes are checked by the service. */
export const THUMBNAIL_UPLOAD_OPTIONS: MulterOptions = {
  limits: { fileSize: MAX_THUMBNAIL_SIZE_BYTES, files: 1 },
};

/** True when the bytes really are a PDF. The MIME type comes from the client and can't be trusted on its own. */
export const isPdfBuffer = (buffer: Buffer | undefined) =>
  !!buffer && buffer.subarray(0, PDF_SIGNATURE.length).toString('latin1') === PDF_SIGNATURE;

const isWebp = (buffer: Buffer) =>
  buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP';

const isJpeg = (buffer: Buffer) => buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

/**
 * The extension to store a preview with, or `undefined` when it is refused: only WebP or JPEG, at most 100 KB, and
 * the bytes must match the claimed type.
 */
export const thumbnailExtension = (file: Express.Multer.File | undefined) => {
  if (!file?.buffer || file.size > MAX_THUMBNAIL_SIZE_BYTES) return undefined;
  const extension = THUMBNAIL_EXTENSIONS[file.mimetype];
  if (extension === 'webp' && isWebp(file.buffer)) return extension;
  if (extension === 'jpg' && isJpeg(file.buffer)) return extension;
  return undefined;
};
