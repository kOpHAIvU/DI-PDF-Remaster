import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  /** Keep passport's failure message (e.g. a password account) so `UnauthorizedRedirectFilter` can tell causes apart. */
  handleRequest<TUser>(err: unknown, user: TUser, info?: { message?: string }): TUser {
    if (err instanceof Error) throw err;
    if (!user) throw new UnauthorizedException(info?.message);
    return user;
  }
}
