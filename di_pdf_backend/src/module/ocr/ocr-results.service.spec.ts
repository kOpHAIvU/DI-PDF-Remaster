import { Model, Types } from 'mongoose';

import { OcrJobs } from './ocr-jobs.service';
import { OcrResults } from './ocr-results.service';
import { OCR_MAX_ATTEMPTS } from './ocr.constants';
import { OcrText } from './schemas/ocr-text.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { SearchIndexQueue } from '../search/search-queue.service';

const fileId = new Types.ObjectId();
const lean = (value: unknown) => ({ select: () => ({ lean: () => Promise.resolve(value) }) });

describe('OcrResults', () => {
  let ocrTextModel: { findOne: jest.Mock; updateOne: jest.Mock };
  let pdfFileModel: { findById: jest.Mock };
  let jobs: { queue: jest.Mock; park: jest.Mock; remove: jest.Mock };
  let searchQueue: { publish: jest.Mock };
  let results: OcrResults;

  const row = (overrides: object = {}) => ({ jobId: 'job-1', attempt: 1, status: 'pending', ...overrides });
  const result = (overrides: object = {}) => ({
    jobId: 'job-1',
    fileId: fileId.toString(),
    status: 'done',
    pages: [{ page: 1, text: 'Hợp đồng', confidence: 88 }],
    skippedPages: 0,
    ...overrides,
  });

  beforeEach(() => {
    ocrTextModel = { findOne: jest.fn(() => lean(row())), updateOne: jest.fn().mockResolvedValue({}) };
    pdfFileModel = { findById: jest.fn(() => lean({ storagePath: 'pdfs/a.pdf' })) };
    jobs = {
      queue: jest.fn().mockResolvedValue(undefined),
      park: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    searchQueue = { publish: jest.fn() };
    results = new OcrResults(
      ocrTextModel as unknown as Model<OcrText>,
      pdfFileModel as unknown as Model<PdfFile>,
      jobs as unknown as OcrJobs,
      searchQueue as unknown as SearchIndexQueue,
    );
  });

  it('stores recognised pages for the current job and re-indexes the file', async () => {
    await expect(results.handle(result())).resolves.toBe('stored');
    expect(ocrTextModel.updateOne).toHaveBeenCalledWith(
      { fileId, jobId: 'job-1', status: 'pending' },
      { $set: { status: 'done', reason: null, pages: [{ page: 1, text: 'Hợp đồng' }] } },
    );
    expect(searchQueue.publish).toHaveBeenCalledWith('file.content', [fileId]);
  });

  it('stores not_needed without re-indexing', async () => {
    await expect(results.handle(result({ status: 'not_needed', pages: [] }))).resolves.toBe('stored');
    expect(searchQueue.publish).not.toHaveBeenCalled();
  });

  it('rejects a malformed result without touching anything', async () => {
    await expect(results.handle({ jobId: 'job-1' })).resolves.toBe('ignored');
    expect(ocrTextModel.findOne).not.toHaveBeenCalled();
  });

  it.each([
    ['an old job', row({ jobId: 'job-0' })],
    ['a job already finished (a duplicate)', row({ status: 'done' })],
    ['a file with no row', null],
  ])('ignores a result for %s', async (_, current) => {
    ocrTextModel.findOne.mockReturnValue(lean(current));
    await expect(results.handle(result())).resolves.toBe('ignored');
    expect(ocrTextModel.updateOne).not.toHaveBeenCalled();
  });

  it('drops the row of a file deleted meanwhile', async () => {
    pdfFileModel.findById.mockReturnValue(lean(null));
    await expect(results.handle(result())).resolves.toBe('ignored');
    expect(jobs.remove).toHaveBeenCalledWith(fileId);
  });

  it('retries a retryable failure with a new job', async () => {
    await expect(results.handle(result({ status: 'failed', reason: 'timeout', pages: [] }))).resolves.toBe('retried');
    expect(jobs.queue).toHaveBeenCalledWith(fileId, 'pdfs/a.pdf', 2);
  });

  it('gives up after the last attempt and parks the job', async () => {
    ocrTextModel.findOne.mockReturnValue(lean(row({ attempt: OCR_MAX_ATTEMPTS })));
    await expect(results.handle(result({ status: 'failed', reason: 'error', pages: [] }))).resolves.toBe('failed');
    expect(jobs.queue).not.toHaveBeenCalled();
    expect(ocrTextModel.updateOne).toHaveBeenCalledWith(expect.anything(), {
      $set: { status: 'failed', reason: 'error', pages: [] },
    });
    expect(jobs.park).toHaveBeenCalledWith(fileId.toString(), 'job-1', OCR_MAX_ATTEMPTS, 'error');
  });

  it('never retries a final failure', async () => {
    await expect(results.handle(result({ status: 'failed', reason: 'encrypted', pages: [] }))).resolves.toBe('failed');
    expect(jobs.queue).not.toHaveBeenCalled();
  });

  it('throws when MongoDB fails, so the message goes back on the queue', async () => {
    ocrTextModel.updateOne.mockRejectedValue(new Error('db down'));
    await expect(results.handle(result())).rejects.toThrow('db down');
  });
});
