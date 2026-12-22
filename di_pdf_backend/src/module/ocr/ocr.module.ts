import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { OcrQueueModule } from './ocr-queue.module';
import { OcrRequeue } from './ocr-requeue.service';
import { OcrResultsConsumer } from './ocr-results.consumer';
import { OcrResults } from './ocr-results.service';
import { PdfFile, PdfFileSchema } from '../pdf-files/schemas/pdf-file.schema';
import { SearchQueueModule } from '../search/search-queue.module';

/** Reads the OCR worker's results and queues stale jobs again (docs/design/ocr-worker-design.md, section 3). */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: PdfFile.name, schema: PdfFileSchema }]),
    OcrQueueModule,
    SearchQueueModule,
  ],
  controllers: [OcrResultsConsumer],
  providers: [OcrResults, OcrRequeue],
})
export class OcrModule {}
