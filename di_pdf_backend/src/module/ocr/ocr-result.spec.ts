import { parseOcrResult, shouldRetry } from './ocr-result';
import { OCR_MAX_ATTEMPTS, OCR_MAX_PAGE_NUMBER, OCR_MAX_PAGES, OCR_RETRYABLE_REASONS } from './ocr.constants';

const base = {
  jobId: 'job-1',
  fileId: '65f0c0ffee0000000000abcd',
  status: 'done',
  pages: [{ page: 2, text: 'b', confidence: 80 }],
  skippedPages: 0,
};

describe('parseOcrResult', () => {
  it.each([
    ['a string', 'nope'],
    ['an array', []],
    ['a missing jobId', { ...base, jobId: undefined }],
    ['a bad fileId', { ...base, fileId: 'x' }],
    [
      'too many pages',
      {
        ...base,
        pages: Array.from({ length: OCR_MAX_PAGES + 1 }, (_, i) => ({ page: i + 1, text: 'a', confidence: 90 })),
      },
    ],
    ['a duplicate page', { ...base, pages: [base.pages[0], base.pages[0]] }],
    [
      'a page number past the limit',
      { ...base, pages: [{ page: OCR_MAX_PAGE_NUMBER + 1, text: 'a', confidence: 90 }] },
    ],
    ['a fractional page', { ...base, pages: [{ page: 1.5, text: 'a', confidence: 90 }] }],
    ['a confidence over 100', { ...base, pages: [{ page: 1, text: 'a', confidence: 101 }] }],
    ['text that is not a string', { ...base, pages: [{ page: 1, text: 5, confidence: 90 }] }],
    ['a negative skippedPages', { ...base, skippedPages: -1 }],
    ['a failure with an unknown reason', { ...base, status: 'failed', reason: 'oops' }],
  ])('rejects %s', (_, payload) => {
    expect(parseOcrResult(payload).ok).toBe(false);
  });

  it('drops empty pages and cuts long ones to the index limit', () => {
    const check = parseOcrResult({
      ...base,
      pages: [
        { page: 1, text: '   \n ', confidence: 90 },
        { page: 2, text: 'x'.repeat(30_000), confidence: 90 },
      ],
    });
    if (!check.ok) throw new Error(check.error);
    expect(check.result.pages).toHaveLength(1);
    expect(check.result.pages[0].text).toHaveLength(20_000);
  });

  it('ignores pages on a result that is not done', () => {
    const check = parseOcrResult({ ...base, status: 'not_needed' });
    expect(check.ok && check.result.pages).toEqual([]);
  });
});

describe('shouldRetry', () => {
  it('retries error, timeout and url_expired until the last attempt', () => {
    for (const reason of ['error', 'timeout', 'url_expired'] as const) {
      expect(shouldRetry(reason, 1, OCR_RETRYABLE_REASONS, OCR_MAX_ATTEMPTS)).toBe(true);
      expect(shouldRetry(reason, OCR_MAX_ATTEMPTS, OCR_RETRYABLE_REASONS, OCR_MAX_ATTEMPTS)).toBe(false);
    }
  });

  it('never retries encrypted, damaged or too_large', () => {
    for (const reason of ['encrypted', 'damaged', 'too_large'] as const) {
      expect(shouldRetry(reason, 1, OCR_RETRYABLE_REASONS, OCR_MAX_ATTEMPTS)).toBe(false);
    }
  });
});
