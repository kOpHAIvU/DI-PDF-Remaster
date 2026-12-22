import { JwtService } from '@nestjs/jwt';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController verifyCode', () => {
  const verifyCode = jest.fn();
  const controller = new AuthController({ verifyCode } as unknown as AuthService, {} as unknown as JwtService);

  it('passes the code on', () => {
    void controller.verifyCode('abc');
    expect(verifyCode).toHaveBeenLastCalledWith('abc');
  });

  it.each([[['a', 'b']], [undefined], [{ $ne: null }]])('treats %j as a missing code', (codeId) => {
    void controller.verifyCode(codeId);
    expect(verifyCode).toHaveBeenLastCalledWith('');
  });
});
