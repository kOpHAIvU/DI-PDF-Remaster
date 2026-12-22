import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AccessTokensController } from './access-tokens.controller';
import { AccessTokensService } from './access-tokens.service';
import { AccessToken, AccessTokenSchema } from './schemas/access-token.schema';
import { User, UserSchema } from '../user/schemas/user.schema';

/** Depends on schemas only, so `AppModule` (for `JwtAuthGuard`) and `AuthModule` can import it without a cycle. */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AccessToken.name, schema: AccessTokenSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [AccessTokensController],
  providers: [AccessTokensService],
  exports: [AccessTokensService],
})
export class AccessTokensModule {}
