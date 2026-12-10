import { HttpException, HttpStatus } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { Readable } from 'stream';

import {
  INVALID_PAGE_RANGE,
  MAX_UPLOAD_SIZE_BYTES,
  MERGE_MAX_FILES,
  ONLY_PDF_ALLOWED,
  PDF_MIME_TYPE,
} from './pdf-files.constants';

/** Multer options for `POST /pdf-files/merge`: PDFs from the computer, each at most 1 MB, as upload allows. */
export const MERGE_UPLOAD_OPTIONS: MulterOptions = {
  limits: { fileSize: MAX_UPLOAD_SIZE_BYTES, files: MERGE_MAX_FILES },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype === PDF_MIME_TYPE) callback(null, true);
    else callback(new HttpException(ONLY_PDF_ALLOWED, HttpStatus.BAD_REQUEST), false);
  },
};

/** An error that names the plan's part it concerns (0-based), so the dialog can mark that row (spec section 4). */
export const partError = (status: number, message: string, part: number, detail?: Record<string, unknown>) =>
  new HttpException({ statusCode: status, message, part, ...detail }, status);

/**
 * Pages to keep from a range like `1-3, 5, 8-` (1-based, ascending, no repeats; `8-` runs to the end), as 0-based
 * indexes. Empty or missing: every page. Throws `RangeError` with what's wrong.
 */
export function parsePageRange(text: string | undefined, pageCount: number): number[] {
  const all = Array.from({ length: pageCount }, (_, index) => index);
  if (!text?.trim()) return all;
  const pages: number[] = [];
  for (const part of text.split(',')) {
    const match = /^\s*(\d+)\s*(?:(-)\s*(\d*)\s*)?$/.exec(part);
    if (!match) throw new RangeError(INVALID_PAGE_RANGE);
    const from = Number(match[1]);
    const to = match[2] ? (match[3] ? Number(match[3]) : pageCount) : from;
    if (from < 1 || to < from || to > pageCount) throw new RangeError(INVALID_PAGE_RANGE);
    for (let page = from; page <= to; page += 1) {
      if (pages.length > 0 && page - 1 <= pages[pages.length - 1]) throw new RangeError(INVALID_PAGE_RANGE);
      pages.push(page - 1);
    }
  }
  return pages;
}

/** An S3 body (stream or SDK v3 body) as bytes. */
export async function bodyToBuffer(body: unknown): Promise<Buffer> {
  const sdkBody = body as { transformToByteArray?: () => Promise<Uint8Array> };
  if (typeof sdkBody?.transformToByteArray === 'function') return Buffer.from(await sdkBody.transformToByteArray());
  const chunks: Buffer[] = [];
  for await (const chunk of body as Readable) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}
