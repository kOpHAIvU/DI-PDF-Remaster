import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy } from '@nestjs/microservices';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { lastValueFrom } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';

import { AwsService } from '@/aws/aws.service';

import { isOcrEnabled } from './ocr.config';
import {
  OCR_DEAD_LETTER_CLIENT,
  OCR_DEAD_LETTER_PATTERN,
  OCR_JOB_PATTERN,
  OCR_JOBS_CLIENT,
  OCR_URL_TTL_SECONDS,
} from './ocr.constants';
import { OcrDeadLetter, OcrFailReason, OcrJobMessage } from './ocr.types';
import { OcrText } from './schemas/ocr-text.schema';

/**
 * Queues files for the OCR worker (docs/design/ocr-worker-design.md). Each job carries a presigned URL to one file, so
 * the worker needs no S3 or database credentials. Does nothing while `OCR_ENABLED` is off.
 */
@Injectable()
export class OcrJobs {
  private readonly logger = new Logger(OcrJobs.name);
  readonly enabled: boolean;

  constructor(
    @Inject(OCR_JOBS_CLIENT) private readonly client: ClientProxy,
    @Inject(OCR_DEAD_LETTER_CLIENT) private readonly deadLetter: ClientProxy,
    @InjectModel(OcrText.name) private readonly ocrTextModel: Model<OcrText>,
    private readonly awsService: AwsService,
    configService: ConfigService,
  ) {
    this.enabled = isOcrEnabled(configService);
  }

  /** After an upload or a merge. Never throws (rule O6): a failure is logged, and the daily requeue catches up. */
  request(fileId: Types.ObjectId | string, storagePath: string) {
    if (!this.enabled) return;
    this.queue(fileId, storagePath, 1).catch((error: unknown) =>
      this.logger.warn(`Could not queue OCR for ${fileId.toString()}: ${String(error)}`),
    );
  }

  /**
   * Makes a new current job for the file and publishes it. The row is written first, so a job that never reaches the
   * queue stays `pending` and is queued again by `OcrRequeue`. Throws when S3, MongoDB or RabbitMQ fails.
   */
  async queue(fileId: Types.ObjectId | string, storagePath: string, attempt: number) {
    const jobId = uuidv4();
    const url = await this.awsService.getPresignedUrl(storagePath, OCR_URL_TTL_SECONDS);
    await this.ocrTextModel.updateOne(
      { fileId: new Types.ObjectId(fileId.toString()) },
      { $set: { jobId, attempt, requestedAt: new Date(), status: 'pending', reason: null, pages: [] } },
      { upsert: true },
    );
    const job: OcrJobMessage = { jobId, fileId: fileId.toString(), url, attempt };
    await lastValueFrom(this.client.emit(OCR_JOB_PATTERN, job), { defaultValue: undefined });
  }

  /** After the last attempt: keeps the job, without its URL, for a person to look at. */
  async park(fileId: string, jobId: string, attempt: number, reason: OcrFailReason) {
    this.logger.warn(`OCR of ${fileId} failed after ${attempt} attempts (${reason}), moved to the dead-letter queue`);
    const parked: OcrDeadLetter = { fileId, jobId, attempt, reason, failedAt: new Date().toISOString() };
    await lastValueFrom(this.deadLetter.emit(OCR_DEAD_LETTER_PATTERN, parked), { defaultValue: undefined });
  }

  /** With the file's other data when it is deleted forever. */
  async remove(fileId: Types.ObjectId | string) {
    await this.ocrTextModel.deleteOne({ fileId: new Types.ObjectId(fileId.toString()) });
  }
}
