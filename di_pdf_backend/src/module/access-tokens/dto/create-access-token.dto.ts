import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';

import {
  ACCESS_TOKEN_EXPIRY_DAYS,
  ACCESS_TOKEN_NAME_MAX_LENGTH,
  ACCESS_TOKEN_NAME_MESSAGE,
  DEFAULT_ACCESS_TOKEN_EXPIRY_DAYS,
} from '../access-tokens.constants';

export class CreateAccessTokenDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, ACCESS_TOKEN_NAME_MAX_LENGTH, { message: ACCESS_TOKEN_NAME_MESSAGE })
  name: string;

  @IsOptional()
  @IsIn(ACCESS_TOKEN_EXPIRY_DAYS)
  expiresInDays: number = DEFAULT_ACCESS_TOKEN_EXPIRY_DAYS;
}
