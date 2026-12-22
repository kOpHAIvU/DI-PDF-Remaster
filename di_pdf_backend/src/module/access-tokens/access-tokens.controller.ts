import { Body, Controller, Delete, Get, Param, Post, Request } from '@nestjs/common';

import { AuthenticatedRequest } from '@/common/types/request.types';

import { AllowAccessToken } from './access-token.decorator';
import { AccessTokensService } from './access-tokens.service';
import { AccessTokenRequest, AccessTokenScope } from './access-tokens.types';
import { CreateAccessTokenDto } from './dto/create-access-token.dto';

/**
 * Managing tokens needs the sign-in JWT: a token can't list, create or revoke tokens (no `@AllowAccessToken`).
 * Only `current` is open to tokens.
 */
@Controller('auth/tokens')
export class AccessTokensController {
  constructor(private readonly accessTokens: AccessTokensService) {}

  @Get()
  list(@Request() req: AuthenticatedRequest) {
    return this.accessTokens.list(req.user._id);
  }

  @Post()
  create(@Request() req: AuthenticatedRequest, @Body() body: CreateAccessTokenDto) {
    return this.accessTokens.create(req.user._id, body);
  }

  /** Declared before `:id` so it isn't read as a token id. */
  @Get('current')
  @AllowAccessToken(AccessTokenScope.READ)
  current(@Request() req: AccessTokenRequest) {
    return this.accessTokens.current(req.user);
  }

  @Delete(':id')
  revoke(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.accessTokens.revoke(req.user._id, id);
  }
}
