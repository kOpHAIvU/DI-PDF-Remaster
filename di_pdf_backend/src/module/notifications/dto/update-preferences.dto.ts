import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { EmailFrequency } from '../schemas/notification-preference.schema';

export class ChannelSettingDto {
  @IsBoolean()
  inApp: boolean;

  @IsBoolean()
  email: boolean;
}

/** `PUT /notifications/preferences`. Every field is optional; unknown notification types are ignored. */
export class UpdatePreferencesDto {
  @IsOptional()
  @IsObject()
  @ValidateNested({ each: true })
  @Type(() => ChannelSettingDto)
  channels?: Record<string, ChannelSettingDto>;

  @IsOptional()
  @IsEnum(EmailFrequency)
  emailFrequency?: EmailFrequency;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(23)
  summaryHour?: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timeZone?: string;

  @IsOptional()
  @IsBoolean()
  skipEmailWhenOpen?: boolean;
}
