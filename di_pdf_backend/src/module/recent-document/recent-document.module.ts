import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthService } from '@/auth/auth.service';
import { JwtStrategy } from '@/auth/passport/jwt.strategy';
import { LocalStrategy } from '@/auth/passport/local.strategy';
import { AwsModule } from '@/aws/aws.module';
import { EmailModule } from '@/mail/email.module';
import { NotificationsModule } from '@/module/notifications/notifications.module';

import { RecentDocumentController } from './recent-document.controller';
import { RecentDocumentService } from './recent-document.service';
import { LibraryModule } from '../library/library.module';
import { PdfFilesModule } from '../pdf-files/pdf-files.module';
import { UserModule } from '../user/user.module';
import { RecentDocument, RecentDocumentSchema } from './schemas/recent-document.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: RecentDocument.name, schema: RecentDocumentSchema }]),
    forwardRef(() => UserModule),
    forwardRef(() => PdfFilesModule),
    EmailModule,
    NotificationsModule,
    AwsModule,
    LibraryModule,
  ],
  controllers: [RecentDocumentController],
  providers: [RecentDocumentService, AuthService, JwtStrategy, LocalStrategy],
  exports: [RecentDocumentService, MongooseModule],
})
export class RecentDocumentModule {}
