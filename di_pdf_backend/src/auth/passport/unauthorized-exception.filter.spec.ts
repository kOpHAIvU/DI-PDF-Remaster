import { ArgumentsHost, UnauthorizedException } from '@nestjs/common';

import { PASSWORD_ACCOUNT_MESSAGE } from '../auth.constants';
import { UnauthorizedRedirectFilter } from './unauthorized-exception.filter';

describe('UnauthorizedRedirectFilter', () => {
  const redirectFor = (exception: UnauthorizedException) => {
    const redirect = jest.fn();
    const host = { switchToHttp: () => ({ getResponse: () => ({ redirect }) }) } as unknown as ArgumentsHost;
    new UnauthorizedRedirectFilter().catch(exception, host);
    return redirect.mock.calls[0][0] as string;
  };

  it('sends a password account to sign in with its password', () => {
    expect(redirectFor(new UnauthorizedException(PASSWORD_ACCOUNT_MESSAGE))).toMatch(/\?error=default-account$/);
  });

  it('treats a cancel or any other failure as google-failed', () => {
    expect(redirectFor(new UnauthorizedException())).toMatch(/\?error=google-failed$/);
    expect(redirectFor(new UnauthorizedException('access_denied'))).toMatch(/\?error=google-failed$/);
  });
});
