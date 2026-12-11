import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AwsModule } from '@/aws/aws.module';
import { GateWayModule } from '@/common/gateway/gateway.module';

import { AnnotationHistoryService } from './annotation-history.service';
import { AnnotationsController } from './annotations.controller';
import { AnnotationsService } from './annotations.service';
import { AnnotationRevision, AnnotationRevisionSchema } from './schemas/annotation-revision.schema';
import { Annotation, AnnotationSchema } from './schemas/annotation.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { PdfFilesModule } from '../pdf-files/pdf-files.module';
import { SearchQueueModule } from '../search/search-queue.module';
import { User, UserSchema } from '../user/schemas/user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Annotation.name, schema: AnnotationSchema },
      { name: AnnotationRevision.name, schema: AnnotationRevisionSchema },
      { name: User.name, schema: UserSchema },
    ]),
    forwardRef(() => PdfFilesModule),
    AwsModule,
    GateWayModule,
    SearchQueueModule,
    NotificationsModule,
  ],
  controllers: [AnnotationsController],
  providers: [AnnotationsService, AnnotationHistoryService],
  exports: [MongooseModule, AnnotationsService],
})
export class AnnotationsModule {}
