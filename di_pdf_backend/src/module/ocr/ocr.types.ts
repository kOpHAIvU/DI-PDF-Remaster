/** The JSON of `docs/design/ocr-worker-design.md`, section 2. Samples: `di_pdf_ocr/contract/`. */
export type OcrResultStatus = 'done' | 'not_needed' | 'no_text' | 'failed';
export type OcrRowStatus = 'pending' | OcrResultStatus;
export type OcrFailReason = 'encrypted' | 'damaged' | 'too_large' | 'timeout' | 'url_expired' | 'error';

export interface OcrJobMessage {
  jobId: string;
  fileId: string;
  /** Presigned S3 URL: a credential, never logged. */
  url: string;
  attempt: number;
}

export interface OcrPage {
  page: number;
  text: string;
  confidence: number;
}

export interface OcrResultMessage {
  jobId: string;
  fileId: string;
  status: OcrResultStatus;
  pages: OcrPage[];
  skippedPages: number;
  reason?: OcrFailReason;
}

/** Parked in `ocr_jobs.dead` after the last attempt. Carries no URL. */
export interface OcrDeadLetter {
  fileId: string;
  jobId: string;
  attempt: number;
  reason: OcrFailReason;
  failedAt: string;
}

export type OcrResultCheck = { ok: true; result: OcrResultMessage } | { ok: false; error: string };

/** What the consumer did with a result. */
export type OcrResultOutcome = 'stored' | 'retried' | 'failed' | 'ignored';
