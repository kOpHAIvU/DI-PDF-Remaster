import 'reflect-metadata';
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { IS_PUBLIC_KEY } from '@/common/decorator/customize';
import { AllowAccessToken } from '@/module/access-tokens/access-token.decorator';
import { INVALID_ACCESS_TOKEN_MESSAGE } from '@/module/access-tokens/access-tokens.constants';
import { AccessTokensService } from '@/module/access-tokens/access-tokens.service';
import { AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

import { JwtAuthGuard } from './jwt-auth.guard';

/** Handlers carrying the same metadata as real routes. */
class Routes {
  @AllowAccessToken(AccessTokenScope.READ)
  open() {
    return 'open';
  }

  closed() {
    return 'closed';
  }
}
Reflect.defineMetadata(IS_PUBLIC_KEY, true, Routes.prototype.closed);
const publicClosed = Routes.prototype.closed;

const tokenUser = {
  _id: 'u1',
  username: 'me@example.com',
  accessToken: { id: 't1', name: 'MCP', scope: AccessTokenScope.READ, expiresAt: new Date() },
};

function setup(handler: () => void, authorization?: string) {
  const req: { headers: Record<string, string>; user?: unknown } = { headers: authorization ? { authorization } : {} };
  const context = {
    getHandler: () => handler,
    getClass: () => Routes,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
  } as unknown as ExecutionContext;
  const accessTokens = { authenticate: jest.fn().mockResolvedValue(tokenUser) };
  const guard = new JwtAuthGuard(new Reflector(), accessTokens as unknown as AccessTokensService);
  return { guard, context, req, accessTokens };
}

describe('JwtAuthGuard (access tokens)', () => {
  it('lets a token into a route opened with @AllowAccessToken and sets req.user', async () => {
    const { guard, context, req, accessTokens } = setup(Routes.prototype.open, 'Bearer dipdf_pat_abc');
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(accessTokens.authenticate).toHaveBeenCalledWith('dipdf_pat_abc');
    expect(req.user).toBe(tokenUser);
  });

  it('answers 403 on a route without the decorator, public ones included', async () => {
    const { guard, context } = setup(publicClosed, 'Bearer dipdf_pat_abc');
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('answers 401 for a revoked token, even on a public route', async () => {
    const { guard, context, accessTokens } = setup(publicClosed, 'bearer dipdf_pat_revoked');
    accessTokens.authenticate.mockRejectedValue(new UnauthorizedException(INVALID_ACCESS_TOKEN_MESSAGE));
    await expect(guard.canActivate(context)).rejects.toThrow(INVALID_ACCESS_TOKEN_MESSAGE);
  });

  it('leaves JWTs and signed-out visitors to the JWT strategy', async () => {
    const { guard, context, accessTokens } = setup(publicClosed);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(accessTokens.authenticate).not.toHaveBeenCalled();
  });
});
