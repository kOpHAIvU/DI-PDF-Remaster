import { ExceptionFilter, Catch, ArgumentsHost, Logger, UnauthorizedException } from '@nestjs/common';

import { GOOGLE_SIGNIN_ERROR, PASSWORD_ACCOUNT_MESSAGE } from '../auth.constants';

import type { Response } from 'express';

/**
 * Google callback failures go back to the sign-in page: `?error=default-account` when the email already has a
 * password account, `?error=google-failed` for everything else (cancelled at Google, token exchange failed).
 */
@Catch(UnauthorizedException)
export class UnauthorizedRedirectFilter implements ExceptionFilter {
  private readonly logger = new Logger(UnauthorizedRedirectFilter.name);

  catch(exception: UnauthorizedException, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const error =
      exception.message === PASSWORD_ACCOUNT_MESSAGE ? GOOGLE_SIGNIN_ERROR.DEFAULT_ACCOUNT : GOOGLE_SIGNIN_ERROR.FAILED;

    this.logger.warn(`Google sign-in failed (${error}), redirecting to sign in`);

    response.redirect(`${process.env.FE_URI}/auth/signin?error=${error}`);
  }
}
