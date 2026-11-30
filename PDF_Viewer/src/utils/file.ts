import * as pdfjsLib from 'pdfjs-dist';

import { ENV } from '~/config/env';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export const MAX_UPLOAD_SIZE = 20 * 1024 * 1024;
export const PDF_MIME_TYPE = 'application/pdf';

export const isPdfMimeType = (mimeType?: string) => mimeType === PDF_MIME_TYPE;

export const isValidUploadFile = (file: File) => file.size <= MAX_UPLOAD_SIZE && isPdfMimeType(file.type);

export async function isPasswordProtectedPdf(file: File): Promise<boolean> {
  try {
    await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    return false;
  } catch (error: unknown) {
    return !!error && typeof error === 'object' && 'name' in error && error.name === 'PasswordException';
  }
}

export const buildShareLink = (fileId: string, token?: string) => `${ENV.FE_URI}/file/${fileId}?shared=${token ?? ''}`;
