import { ExceptionFilter, Catch, ArgumentsHost, Logger, UnauthorizedException } from '@nestjs/common';

import type { Response } from 'express';

@Catch(UnauthorizedException)
export class UnauthorizedRedirectFilter implements ExceptionFilter {
  private readonly logger = new Logger(UnauthorizedRedirectFilter.name);

  catch(exception: UnauthorizedException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    this.logger.warn('Unauthorized access detected, redirecting to sign in');

    response.redirect(`${process.env.FE_URI}/auth/signin?error=default-account`);
  }
}
