import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AwsModule } from '@/aws/aws.module';
import { GateWayModule } from '@/common/gateway/gateway.module';

import { AnnotationsController } from './annotations.controller';
import { AnnotationsService } from './annotations.service';
import { Annotation, AnnotationSchema } from './schemas/annotation.schema';
import { PdfFilesModule } from '../pdf-files/pdf-files.module';
import { SearchQueueModule } from '../search/search-queue.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Annotation.name, schema: AnnotationSchema }]),
    forwardRef(() => PdfFilesModule),
    AwsModule,
    GateWayModule,
    SearchQueueModule,
  ],
  controllers: [AnnotationsController],
  providers: [AnnotationsService],
  exports: [MongooseModule, AnnotationsService],
})
export class AnnotationsModule {}
