import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { MailerModule } from '@nestjs-modules/mailer';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/passport/jwt-auth.guard';
import { AwsModule } from './aws/aws.module';
import { GateWayModule } from './common/gateway/gateway.module';
import { RedisModule } from './common/redis/redis.module';
import { EmailModule } from './mail/email.module';
import { AccessTokensModule } from './module/access-tokens/access-tokens.module';
import { AnnotationsModule } from './module/annotations/annotations.module';
import { LibraryModule } from './module/library/library.module';
import { NotificationsModule } from './module/notifications/notifications.module';
import { OcrModule } from './module/ocr/ocr.module';
import { PdfFilesModule } from './module/pdf-files/pdf-files.module';
import { RecentDocumentModule } from './module/recent-document/recent-document.module';
import { SearchModule } from './module/search/search.module';
import { TrashModule } from './module/trash/trash.module';
import { UserModule } from './module/user/user.module';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        uri: configService.get<string>('MONGODB_URI'),
      }),
      inject: [ConfigService],
    }),
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        transport: {
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: {
            user: configService.get<string>('MAIL_USER'),
            pass: configService.get<string>('MAIL_PASSWORD'),
          },
        },
        defaults: {
          from: '"No Reply" <no-reply@localhost>',
        },
        // Emails are rendered by EmailRenderer (src/mail), which also builds the plain-text part.
      }),
      inject: [ConfigService],
    }),
    ScheduleModule.forRoot(),
    EmailModule,
    AwsModule,
    CacheModule.register(),
    GateWayModule,
    UserModule,
    AuthModule,
    AccessTokensModule,
    RedisModule,
    PdfFilesModule,
    RecentDocumentModule,
    AnnotationsModule,
    LibraryModule,
    TrashModule,
    SearchModule,
    NotificationsModule,
    OcrModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
