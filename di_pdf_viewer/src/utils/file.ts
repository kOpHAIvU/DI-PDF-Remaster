import { ENV } from '~/config/env';

/** pdf.js needs browser globals (DOMMatrix…), so it is loaded on first use instead of at import time. */
const loadPdfJs = async () => {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  return pdfjsLib;
};

export const MAX_UPLOAD_SIZE = 20 * 1024 * 1024;
export const PDF_MIME_TYPE = 'application/pdf';

export const isPdfMimeType = (mimeType?: string) => mimeType === PDF_MIME_TYPE;

export const isValidUploadFile = (file: File) => file.size <= MAX_UPLOAD_SIZE && isPdfMimeType(file.type);

export async function isPasswordProtectedPdf(file: File): Promise<boolean> {
  const pdfjsLib = await loadPdfJs();
  try {
    await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    return false;
  } catch (error: unknown) {
    return !!error && typeof error === 'object' && 'name' in error && error.name === 'PasswordException';
  }
}

export const buildShareLink = (fileId: string, token?: string) => `${ENV.FE_URI}/file/${fileId}?shared=${token ?? ''}`;
