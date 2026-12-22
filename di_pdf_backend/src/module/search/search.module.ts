import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AwsModule } from '@/aws/aws.module';

import { elasticsearchProvider } from './elasticsearch.provider';
import { SearchIndexConsumer } from './search-index.consumer';
import { SearchIndexer } from './search-indexer.service';
import { SearchRateLimitGuard } from './search-rate-limit.guard';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { Annotation, AnnotationSchema } from '../annotations/schemas/annotation.schema';
import { LibraryModule } from '../library/library.module';
import { OcrText, OcrTextSchema } from '../ocr/schemas/ocr-text.schema';

/** Elasticsearch search, the index consumer and the reindex entry point (docs/find-and-organize-documents.md, 6). */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Annotation.name, schema: AnnotationSchema },
      { name: OcrText.name, schema: OcrTextSchema },
    ]),
    LibraryModule,
    AwsModule,
  ],
  controllers: [SearchController, SearchIndexConsumer],
  providers: [elasticsearchProvider, SearchIndexer, SearchService, SearchRateLimitGuard],
  exports: [SearchIndexer, elasticsearchProvider],
})
export class SearchModule {}
