/**
 * Queues existing files for the OCR worker (docs/design/ocr-worker-design.md, section 3): every file with no
 * `ocr_texts` row yet, a few at a time. It waits while `ocr_jobs` still has jobs, so new uploads are never stuck
 * behind the backfill. Safe to stop and run again: files already queued are skipped.
 *
 *   npm run ocr:backfill
 */
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { connect } from 'amqplib';
import { Model, Types } from 'mongoose';

import { AppModule } from '../src/app.module';
import { OcrJobs } from '../src/module/ocr/ocr-jobs.service';
import {
  OCR_BACKFILL_BATCH,
  OCR_BACKFILL_POLL_MS,
  OCR_JOBS_QUEUE,
  OCR_JOBS_QUEUE_ARGUMENTS,
} from '../src/module/ocr/ocr.constants';
import { OcrText } from '../src/module/ocr/schemas/ocr-text.schema';
import { PdfFile } from '../src/module/pdf-files/schemas/pdf-file.schema';
import { rabbitMqUrl } from '../src/module/search/search.config';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const logger = new Logger('ocr:backfill');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  const connection = await connect(rabbitMqUrl(app.get(ConfigService)));
  try {
    const jobs = app.get(OcrJobs);
    if (!jobs.enabled) logger.warn('OCR_ENABLED is off: jobs are queued, but the API will not read their results');
    const files = app.get<Model<PdfFile>>(getModelToken(PdfFile.name));
    const rows = app.get<Model<OcrText>>(getModelToken(OcrText.name));
    const channel = await connection.createChannel();
    await channel.assertQueue(OCR_JOBS_QUEUE, { durable: true, arguments: OCR_JOBS_QUEUE_ARGUMENTS });

    let queued = 0;
    let lastId: Types.ObjectId | null = null;
    for (;;) {
      while ((await channel.checkQueue(OCR_JOBS_QUEUE)).messageCount > 0) await sleep(OCR_BACKFILL_POLL_MS);

      const batch: { _id: Types.ObjectId; storagePath: string }[] = await files
        .find(lastId ? { _id: { $gt: lastId } } : {})
        .sort({ _id: 1 })
        .limit(OCR_BACKFILL_BATCH * 20)
        .select('_id storagePath')
        .lean();
      if (batch.length === 0) break;
      lastId = batch[batch.length - 1]._id;

      const known = new Set(
        (
          await rows
            .find({ fileId: { $in: batch.map((file) => file._id) } })
            .select('fileId')
            .lean()
        ).map((row) => row.fileId.toString()),
      );
      const todo = batch.filter((file) => !known.has(file._id.toString()));
      for (let start = 0; start < todo.length; start += OCR_BACKFILL_BATCH) {
        while ((await channel.checkQueue(OCR_JOBS_QUEUE)).messageCount > 0) await sleep(OCR_BACKFILL_POLL_MS);
        for (const file of todo.slice(start, start + OCR_BACKFILL_BATCH)) {
          try {
            await jobs.queue(file._id, file.storagePath, 1);
            queued += 1;
          } catch (error) {
            logger.warn(`Skipped ${file._id.toString()}: ${String(error)}`);
          }
        }
        logger.log(`${queued} files queued`);
      }
    }
    logger.log(`Done: ${queued} files queued`);
  } finally {
    await connection.close();
    await app.close();
  }
}

void main().then(
  () => process.exit(0),
  (error) => {
    new Logger('ocr:backfill').error(String(error));
    process.exit(1);
  },
);
