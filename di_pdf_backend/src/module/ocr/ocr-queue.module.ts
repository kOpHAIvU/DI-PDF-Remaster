import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { MongooseModule } from '@nestjs/mongoose';

import { AwsModule } from '@/aws/aws.module';

import { OcrJobs } from './ocr-jobs.service';
import {
  OCR_DEAD_LETTER_CLIENT,
  OCR_DEAD_LETTER_QUEUE,
  OCR_JOBS_CLIENT,
  OCR_JOBS_QUEUE,
  OCR_JOBS_QUEUE_ARGUMENTS,
} from './ocr.constants';
import { OcrText, OcrTextSchema } from './schemas/ocr-text.schema';
import { rabbitMqUrl } from '../search/search.config';

const durableClient = (name: string, queue: string, queueArguments?: Record<string, number>) => ({
  name,
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    transport: Transport.RMQ as const,
    options: {
      urls: [rabbitMqUrl(config)],
      queue,
      queueOptions: { durable: true, ...(queueArguments ? { arguments: queueArguments } : {}) },
      persistent: true,
    },
  }),
});

/** Only the publisher and the `ocr_texts` model, so the files module can queue jobs without the result consumer. */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: OcrText.name, schema: OcrTextSchema }]),
    AwsModule,
    ClientsModule.registerAsync([
      durableClient(OCR_JOBS_CLIENT, OCR_JOBS_QUEUE, OCR_JOBS_QUEUE_ARGUMENTS),
      durableClient(OCR_DEAD_LETTER_CLIENT, OCR_DEAD_LETTER_QUEUE),
    ]),
  ],
  providers: [OcrJobs],
  exports: [OcrJobs, MongooseModule],
})
export class OcrQueueModule {}
