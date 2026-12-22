import { OcrFailReason } from './ocr.types';

/** Injection tokens of the publishers (docs/design/ocr-worker-design.md, section 2). */
export const OCR_JOBS_CLIENT = 'OCR_JOBS_CLIENT';
export const OCR_DEAD_LETTER_CLIENT = 'OCR_DEAD_LETTER_CLIENT';

/** The worker reads `ocr_jobs` and writes `ocr_results`. Both declare the queues with the same options. */
export const OCR_JOBS_QUEUE = 'ocr_jobs';
export const OCR_RESULTS_QUEUE = 'ocr_results';
/** Jobs that failed every attempt, kept for a person to inspect. */
export const OCR_DEAD_LETTER_QUEUE = 'ocr_jobs.dead';

export const OCR_JOB_PATTERN = 'ocr.requested';
export const OCR_RESULT_PATTERN = 'ocr.finished';
export const OCR_DEAD_LETTER_PATTERN = 'ocr.dead';

/** Rule O1: the presigned URL and an unread job both last 24 hours. */
export const OCR_URL_TTL_SECONDS = 24 * 60 * 60;
export const OCR_JOB_TTL_MS = OCR_URL_TTL_SECONDS * 1000;

/**
 * `ocr_jobs` is declared with a message TTL. RabbitMQ refuses to redeclare a queue with other arguments, so the worker
 * (`di_pdf_ocr/src/DiPdf.Ocr/Queues.cs`) uses exactly these.
 */
export const OCR_JOBS_QUEUE_ARGUMENTS = { 'x-message-ttl': OCR_JOB_TTL_MS };

/** Rule O3: tries in all for a retryable failure. */
export const OCR_MAX_ATTEMPTS = 3;
export const OCR_RETRYABLE_REASONS: readonly OcrFailReason[] = ['error', 'timeout', 'url_expired'];

/** Limits the API checks on a result (design, section 2). */
export const OCR_MAX_PAGES = 50;
export const OCR_MAX_PAGE_NUMBER = 10_000;

/** Daily: files still `pending` after a day are queued again (rule O1). */
export const OCR_REQUEUE_CRON = '0 30 3 * * *';
export const OCR_REQUEUE_BATCH = 100;

/** Backfill (`scripts/ocr-backfill.ts`): a few files at a time, and only while the job queue is empty. */
export const OCR_BACKFILL_BATCH = 5;
export const OCR_BACKFILL_POLL_MS = 10_000;
