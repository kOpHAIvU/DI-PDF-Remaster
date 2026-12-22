import { Types } from 'mongoose';

import { OCR_MAX_PAGE_NUMBER, OCR_MAX_PAGES } from './ocr.constants';
import { OcrFailReason, OcrPage, OcrResultCheck, OcrResultStatus } from './ocr.types';
import { normalizeText } from '../search/pdf-text';

const STATUSES: readonly OcrResultStatus[] = ['done', 'not_needed', 'no_text', 'failed'];
const REASONS: readonly OcrFailReason[] = ['encrypted', 'damaged', 'too_large', 'timeout', 'url_expired', 'error'];
const MAX_JOB_ID_LENGTH = 100;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStatus = (value: unknown): value is OcrResultStatus =>
  typeof value === 'string' && STATUSES.some((status) => status === value);

const isReason = (value: unknown): value is OcrFailReason =>
  typeof value === 'string' && REASONS.some((reason) => reason === value);

const isCount = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;

const fail = (error: string): OcrResultCheck => ({ ok: false, error });

/**
 * Checks an `ocr.finished` message from the worker, which runs outside this process: every field is checked before it
 * is used. Page text is normalised and cut to the search index's limit, and empty pages are dropped.
 */
export function parseOcrResult(payload: unknown): OcrResultCheck {
  if (!isRecord(payload)) return fail('not an object');
  const { jobId, fileId, status, pages, skippedPages, reason } = payload;
  if (typeof jobId !== 'string' || !jobId || jobId.length > MAX_JOB_ID_LENGTH) return fail('bad jobId');
  if (typeof fileId !== 'string' || !Types.ObjectId.isValid(fileId)) return fail('bad fileId');
  if (!isStatus(status)) return fail('bad status');
  if (status === 'failed' && !isReason(reason)) return fail('bad reason');
  if (!Array.isArray(pages) || pages.length > OCR_MAX_PAGES) return fail('bad pages');
  if (skippedPages !== undefined && !isCount(skippedPages, OCR_MAX_PAGE_NUMBER)) return fail('bad skippedPages');

  const read: OcrPage[] = [];
  const seen = new Set<number>();
  for (const entry of pages) {
    if (!isRecord(entry)) return fail('bad page');
    const { page, text, confidence } = entry;
    if (!isCount(page, OCR_MAX_PAGE_NUMBER) || page < 1 || seen.has(page)) return fail('bad page number');
    if (typeof text !== 'string') return fail('bad page text');
    if (typeof confidence !== 'number' || !(confidence >= 0 && confidence <= 100)) return fail('bad confidence');
    seen.add(page);
    const normalized = normalizeText(text);
    if (normalized) read.push({ page, text: normalized, confidence });
  }
  read.sort((a, b) => a.page - b.page);

  return {
    ok: true,
    result: {
      jobId,
      fileId,
      status,
      pages: status === 'done' ? read : [],
      skippedPages: skippedPages ?? 0,
      ...(status === 'failed' && isReason(reason) ? { reason } : {}),
    },
  };
}

/** Rule O3: a retryable failure is tried again until the last attempt. */
export const shouldRetry = (reason: OcrFailReason, attempt: number, retryable: readonly OcrFailReason[], max: number) =>
  retryable.includes(reason) && attempt < max;
