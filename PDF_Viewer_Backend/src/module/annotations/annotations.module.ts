import { CacheModule } from '@nestjs/cache-manager';
import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthController } from '@/auth/auth.controller';
import { AuthService } from '@/auth/auth.service';
import { JwtStrategy } from '@/auth/passport/jwt.strategy';
import { LocalStrategy } from '@/auth/passport/local.strategy';
import { RedisModule } from '@/common/redis/redis.module';
import { EmailModule } from '@/mail/email.module';

import { AnnotationsController } from './annotations.controller';
import { AnnotationsService } from './annotations.service';
import { Annotation, AnnotationSchema } from './schemas/annotation.schema';
import { PdfFilesModule } from '../pdf-files/pdf-files.module';
import { UserModule } from '../user/user.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Annotation.name, schema: AnnotationSchema }]),
    forwardRef(() => UserModule),
    forwardRef(() => PdfFilesModule),
    RedisModule,
    CacheModule.register(),
    EmailModule,
  ],
  controllers: [AnnotationsController, AuthController],
  providers: [AnnotationsService, AuthService, JwtStrategy, LocalStrategy],
  exports: [MongooseModule, AnnotationsService],
})
export class AnnotationsModule {}
