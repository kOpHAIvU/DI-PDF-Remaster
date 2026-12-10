/** Mirrors `TRASH_RETENTION_DAYS` in `di_pdf_viewer/src/constants/organize.ts`. */
export const TRASH_RETENTION_DAYS = 30;

/** The purge deletes this many files per round. */
export const PURGE_BATCH_SIZE = 100;

/** Every day at 03:00 (server time). */
export const PURGE_CRON = '0 3 * * *';

export const DAY_MS = 86_400_000;
