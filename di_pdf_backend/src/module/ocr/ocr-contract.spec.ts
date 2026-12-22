import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { parseOcrResult } from './ocr-result';
import { OCR_JOB_PATTERN, OCR_RESULT_PATTERN } from './ocr.constants';
import { OcrJobMessage } from './ocr.types';

/** The samples the C# worker's tests read too (di_pdf_ocr/contract/README.md). */
const CONTRACT_DIR = join(__dirname, '..', '..', '..', '..', 'di_pdf_ocr', 'contract');

const read = (name: string): { pattern: unknown; data: unknown } =>
  JSON.parse(readFileSync(join(CONTRACT_DIR, name), 'utf8'));
const samples = (prefix: string) => readdirSync(CONTRACT_DIR).filter((name) => name.startsWith(prefix));

describe('OCR message contract', () => {
  it('has samples to check', () => {
    expect(samples('result-').length).toBeGreaterThanOrEqual(4);
    expect(samples('invalid-').length).toBeGreaterThanOrEqual(1);
  });

  it('the job sample has the fields the API writes', () => {
    const { pattern, data } = read('job.json');
    expect(pattern).toBe(OCR_JOB_PATTERN);
    const job: OcrJobMessage = { jobId: 'j', fileId: 'f', url: 'u', attempt: 1 };
    expect(Object.keys(data as object).sort()).toEqual(Object.keys(job).sort());
  });

  it.each(samples('result-'))('accepts %s', (name) => {
    const { pattern, data } = read(name);
    expect(pattern).toBe(OCR_RESULT_PATTERN);
    expect(parseOcrResult(data).ok).toBe(true);
  });

  it.each(samples('invalid-'))('rejects %s', (name) => {
    expect(parseOcrResult(read(name).data).ok).toBe(false);
  });

  it('keeps the recognised pages of a done result, normalised and in order', () => {
    const check = parseOcrResult(read('result-done.json').data);
    if (!check.ok) throw new Error(check.error);
    expect(check.result.pages).toEqual([
      { page: 1, text: 'HỢP ĐỒNG MUA BÁN Số 12/2026', confidence: 87 },
      { page: 3, text: 'Điều 2. Giá trị hợp đồng', confidence: 74.5 },
    ]);
  });
});
