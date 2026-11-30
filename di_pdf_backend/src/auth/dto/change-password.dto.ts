import { IsNotEmpty, IsString, Matches } from 'class-validator';

import { STRONG_PASSWORD_PATTERN, WEAK_PASSWORD_MESSAGE } from '../auth.constants';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @Matches(STRONG_PASSWORD_PATTERN, { message: WEAK_PASSWORD_MESSAGE })
  newPassword: string;
}
