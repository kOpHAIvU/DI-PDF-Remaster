import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { GateWayModule } from '@/common/gateway/gateway.module';
import { EmailModule } from '@/mail/email.module';

import { NotificationJobsService } from './notification-jobs.service';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { FileOpen, FileOpenSchema } from './schemas/file-open.schema';
import { NotificationPreference, NotificationPreferenceSchema } from './schemas/notification-preference.schema';
import { Notification, NotificationSchema } from './schemas/notification.schema';
import { SecurityNotifier } from './security-notifier.service';
import { PdfFile, PdfFileSchema } from '../pdf-files/schemas/pdf-file.schema';
import { User, UserSchema } from '../user/schemas/user.schema';

/** Depends on schemas only (not on PdfFilesModule or UserModule), so any feature module can import it without a cycle. */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Notification.name, schema: NotificationSchema },
      { name: NotificationPreference.name, schema: NotificationPreferenceSchema },
      { name: FileOpen.name, schema: FileOpenSchema },
      { name: User.name, schema: UserSchema },
      { name: PdfFile.name, schema: PdfFileSchema },
    ]),
    GateWayModule,
    EmailModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationPreferencesService, NotificationJobsService, SecurityNotifier],
  exports: [NotificationsService, SecurityNotifier],
})
export class NotificationsModule {}
