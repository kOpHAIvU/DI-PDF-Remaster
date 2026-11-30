import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthService } from '@/auth/auth.service';
import { JwtStrategy } from '@/auth/passport/jwt.strategy';
import { LocalStrategy } from '@/auth/passport/local.strategy';
import { CloudinaryModule } from '@/common/cloudinary/cloudinary.module';
import { EmailModule } from '@/mail/email.module';

import { PdfFilesModule } from '../pdf-files/pdf-files.module';
import { User, UserSchema } from './schemas/user.schema';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    forwardRef(() => PdfFilesModule),
    CloudinaryModule,
    EmailModule,
  ],
  controllers: [UserController],
  providers: [UserService, AuthService, JwtStrategy, LocalStrategy],
  exports: [UserService, MongooseModule],
})
export class UserModule {}
