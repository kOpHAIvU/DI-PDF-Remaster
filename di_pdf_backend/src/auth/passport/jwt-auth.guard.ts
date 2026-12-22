import { ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import { IS_PUBLIC_KEY } from '@/common/decorator/customize';
import {
  ACCESS_TOKEN_NOT_ALLOWED_MESSAGE,
  ACCESS_TOKEN_SCOPE_KEY,
} from '@/module/access-tokens/access-tokens.constants';
import { AccessTokensService } from '@/module/access-tokens/access-tokens.service';
import { AccessTokenGuardRequest, AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    private readonly accessTokens: AccessTokensService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];

    // Access tokens are checked before the public branch below, which would swallow their errors: a revoked token
    // gets 401 and a route that isn't open to tokens gets 403, on `@Public()` routes too.
    const req = context.switchToHttp().getRequest<AccessTokenGuardRequest>();
    const bearer = bearerToken(req.headers.authorization);
    if (AccessTokensService.isAccessToken(bearer)) {
      const user = await this.accessTokens.authenticate(bearer);
      const required = this.reflector.getAllAndOverride<AccessTokenScope | undefined>(ACCESS_TOKEN_SCOPE_KEY, targets);
      if (!required || !scopeAllows(user.accessToken.scope, required)) {
        throw new ForbiddenException(ACCESS_TOKEN_NOT_ALLOWED_MESSAGE);
      }
      req.user = user;
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets);
    if (isPublic) {
      // Run the JWT strategy so `req.user` is set when a valid token is sent, but never block the request.
      try {
        await super.canActivate(context);
      } catch {
        // No token or an invalid one: continue as a signed-out visitor.
      }
      return true;
    }

    await super.canActivate(context);
    return true;
  }

  handleRequest<TUser = unknown>(err: unknown, user: TUser, _info: unknown, context: ExecutionContext): TUser {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return user;
    }

    if (err || !user) {
      throw err instanceof Error ? err : new UnauthorizedException();
    }

    return user;
  }
}

/** The value after `Bearer ` in an `Authorization` header, if there is one. */
function bearerToken(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  const [scheme, value] = header.trim().split(/\s+/, 2);
  return scheme?.toLowerCase() === 'bearer' && value ? value : null;
}

/** Phase 1 has one scope; when `write` arrives it will also allow `read` routes. */
function scopeAllows(granted: AccessTokenScope, required: AccessTokenScope): boolean {
  return granted === required;
}
