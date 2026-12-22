import { Model, Types } from 'mongoose';

import { OcrJobs } from './ocr-jobs.service';
import { OcrRequeue } from './ocr-requeue.service';
import { OCR_JOB_TTL_MS } from './ocr.constants';
import { OcrText } from './schemas/ocr-text.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

describe('OcrRequeue', () => {
  const kept = new Types.ObjectId();
  const gone = new Types.ObjectId();
  let find: jest.Mock;
  let jobs: { enabled: boolean; queue: jest.Mock; remove: jest.Mock };
  let requeue: OcrRequeue;

  beforeEach(() => {
    const rows = [
      { fileId: kept, attempt: 2 },
      { fileId: gone, attempt: 1 },
    ];
    find = jest.fn(() => ({
      sort: () => ({ limit: () => ({ select: () => ({ lean: () => Promise.resolve(rows) }) }) }),
    }));
    const pdfFileModel = {
      findById: jest.fn((id: Types.ObjectId) => ({
        select: () => ({ lean: () => Promise.resolve(id === kept ? { storagePath: 'pdfs/k.pdf' } : null) }),
      })),
    };
    jobs = {
      enabled: true,
      queue: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    requeue = new OcrRequeue(
      { find } as unknown as Model<OcrText>,
      pdfFileModel as unknown as Model<PdfFile>,
      jobs as unknown as OcrJobs,
    );
  });

  it('queues files pending for over a day again, keeping their attempt, and forgets deleted ones', async () => {
    const now = new Date('2026-12-22T03:30:00Z');
    await expect(requeue.requeueStale(now)).resolves.toBe(1);
    expect(find).toHaveBeenCalledWith({
      status: 'pending',
      requestedAt: { $lt: new Date(now.getTime() - OCR_JOB_TTL_MS) },
    });
    expect(jobs.queue).toHaveBeenCalledWith(kept, 'pdfs/k.pdf', 2);
    expect(jobs.remove).toHaveBeenCalledWith(gone);
  });

  it('does nothing while OCR is off', async () => {
    jobs.enabled = false;
    await expect(requeue.requeueStale()).resolves.toBe(0);
    expect(find).not.toHaveBeenCalled();
  });
});
