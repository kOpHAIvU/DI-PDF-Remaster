import { CacheModule } from '@nestjs/cache-manager';
import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthController } from '@/auth/auth.controller';
import { AuthService } from '@/auth/auth.service';
import { JwtStrategy } from '@/auth/passport/jwt.strategy';
import { LocalStrategy } from '@/auth/passport/local.strategy';
import { AwsModule } from '@/aws/aws.module';
import { GateWayModule } from '@/common/gateway/gateway.module';
import { RedisModule } from '@/common/redis/redis.module';
import { EmailModule } from '@/mail/email.module';

import { PdfFilesController } from './pdf-files.controller';
import { PdfFilesService } from './pdf-files.service';
import { AnnotationsModule } from '../annotations/annotations.module';
import { LibraryModule } from '../library/library.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OcrQueueModule } from '../ocr/ocr-queue.module';
import { SearchQueueModule } from '../search/search-queue.module';
import { UserModule } from '../user/user.module';
import { PdfFile, PdfFileSchema } from './schemas/pdf-file.schema';
import { RecentDocumentModule } from '../recent-document/recent-document.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: PdfFile.name, schema: PdfFileSchema }]),
    forwardRef(() => UserModule),
    forwardRef(() => RecentDocumentModule),
    forwardRef(() => AnnotationsModule),
    RedisModule,
    CacheModule.register(),
    EmailModule,
    AwsModule,
    GateWayModule,
    LibraryModule,
    SearchQueueModule,
    NotificationsModule,
    OcrQueueModule,
  ],
  controllers: [PdfFilesController, AuthController],
  providers: [PdfFilesService, AuthService, JwtStrategy, LocalStrategy],
  exports: [PdfFilesService, MongooseModule],
})
export class PdfFilesModule {}
