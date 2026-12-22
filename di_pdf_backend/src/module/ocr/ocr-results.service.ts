import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { OcrJobs } from './ocr-jobs.service';
import { parseOcrResult, shouldRetry } from './ocr-result';
import { OCR_MAX_ATTEMPTS, OCR_RETRYABLE_REASONS } from './ocr.constants';
import { OcrResultOutcome } from './ocr.types';
import { OcrText } from './schemas/ocr-text.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { SearchIndexQueue } from '../search/search-queue.service';

/**
 * Applies one `ocr.finished` message. A result may come twice, late, or for a deleted file (rule O4): only the current
 * job of a file that still exists, while it is `pending`, changes anything. Throws only when MongoDB or RabbitMQ
 * fails, so the consumer can put the message back.
 */
@Injectable()
export class OcrResults {
  private readonly logger = new Logger(OcrResults.name);

  constructor(
    @InjectModel(OcrText.name) private readonly ocrTextModel: Model<OcrText>,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    private readonly jobs: OcrJobs,
    private readonly searchQueue: SearchIndexQueue,
  ) {}

  async handle(payload: unknown): Promise<OcrResultOutcome> {
    const check = parseOcrResult(payload);
    if (!check.ok) {
      this.logger.warn(`Rejected an OCR result: ${check.error}`);
      return 'ignored';
    }
    const result = check.result;
    const fileId = new Types.ObjectId(result.fileId);

    const row = await this.ocrTextModel.findOne({ fileId }).select('jobId attempt status').lean();
    if (!row || row.jobId !== result.jobId || row.status !== 'pending') return 'ignored';

    const file = await this.pdfFileModel.findById(fileId).select('storagePath').lean();
    if (!file) {
      await this.jobs.remove(fileId);
      return 'ignored';
    }

    const current = { fileId, jobId: result.jobId, status: 'pending' as const };
    if (result.status === 'failed') {
      const reason = result.reason ?? 'error';
      if (shouldRetry(reason, row.attempt, OCR_RETRYABLE_REASONS, OCR_MAX_ATTEMPTS)) {
        this.logger.warn(`OCR of ${result.fileId} attempt ${row.attempt} failed (${reason}), retrying`);
        await this.jobs.queue(fileId, file.storagePath, row.attempt + 1);
        return 'retried';
      }
      await this.ocrTextModel.updateOne(current, { $set: { status: 'failed', reason, pages: [] } });
      await this.jobs.park(result.fileId, result.jobId, row.attempt, reason);
      return 'failed';
    }

    const pages = result.pages.map(({ page, text }) => ({ page, text }));
    await this.ocrTextModel.updateOne(current, { $set: { status: result.status, reason: null, pages } });
    if (pages.length > 0) this.searchQueue.publish('file.content', [fileId]);
    return 'stored';
  }
}
