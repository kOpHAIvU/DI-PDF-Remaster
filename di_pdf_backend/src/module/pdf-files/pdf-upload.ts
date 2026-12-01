import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

import { MAX_UPLOAD_SIZE_BYTES, ONLY_PDF_ALLOWED, PDF_MIME_TYPE, PDF_SIGNATURE } from './pdf-files.constants';

/** Multer options for `POST /pdf-files/upload`: kept in memory, one PDF, at most 20 MB (413 above that). */
export const PDF_UPLOAD_OPTIONS: MulterOptions = {
  limits: { fileSize: MAX_UPLOAD_SIZE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype === PDF_MIME_TYPE) callback(null, true);
    else callback(new BadRequestException(ONLY_PDF_ALLOWED), false);
  },
};

/** True when the bytes really are a PDF. The MIME type comes from the client and can't be trusted on its own. */
export const isPdfBuffer = (buffer: Buffer | undefined) =>
  !!buffer && buffer.subarray(0, PDF_SIGNATURE.length).toString('latin1') === PDF_SIGNATURE;
