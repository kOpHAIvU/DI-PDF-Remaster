import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model } from 'mongoose';

import { OcrJobs } from './ocr-jobs.service';
import { OCR_JOB_TTL_MS, OCR_REQUEUE_BATCH, OCR_REQUEUE_CRON } from './ocr.constants';
import { OcrText } from './schemas/ocr-text.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

/**
 * Rule O1: a job expires unread after a day, so files still `pending` after a day are queued again with a new URL.
 * A worker that was off for days catches up. This is not a failed attempt, so the attempt number stays.
 */
@Injectable()
export class OcrRequeue {
  private readonly logger = new Logger(OcrRequeue.name);

  constructor(
    @InjectModel(OcrText.name) private readonly ocrTextModel: Model<OcrText>,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    private readonly jobs: OcrJobs,
  ) {}

  @Cron(OCR_REQUEUE_CRON)
  async requeueStale(now = new Date()) {
    if (!this.jobs.enabled) return 0;
    const before = new Date(now.getTime() - OCR_JOB_TTL_MS);
    let queued = 0;
    for (;;) {
      const rows = await this.ocrTextModel
        .find({ status: 'pending', requestedAt: { $lt: before } })
        .sort({ requestedAt: 1 })
        .limit(OCR_REQUEUE_BATCH)
        .select('fileId attempt')
        .lean();
      for (const row of rows) {
        const file = await this.pdfFileModel.findById(row.fileId).select('storagePath').lean();
        if (!file) {
          await this.jobs.remove(row.fileId);
          continue;
        }
        await this.jobs.queue(row.fileId, file.storagePath, row.attempt);
        queued += 1;
      }
      if (rows.length < OCR_REQUEUE_BATCH) break;
    }
    if (queued > 0) this.logger.log(`Queued ${queued} stale OCR jobs again`);
    return queued;
  }
}
