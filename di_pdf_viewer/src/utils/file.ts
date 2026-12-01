import { ENV } from '~/config/env';

/** pdf.js needs browser globals (DOMMatrix…), so it is loaded on first use instead of at import time. */
const loadPdfJs = async () => {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  return pdfjsLib;
};

export const MAX_UPLOAD_SIZE = 20 * 1024 * 1024;
export const PDF_MIME_TYPE = 'application/pdf';

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB'] as const;

/** `1536000` → `"1.5 MB"`. Decimal units (1 GB = 10^9 bytes), matching the backend quota. */
export const formatBytes = (bytes: number, locale?: string) => {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1000 && unit < BYTE_UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: unit === 0 ? 0 : 1 }).format(value);
  return `${formatted} ${BYTE_UNITS[unit]}`;
};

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
