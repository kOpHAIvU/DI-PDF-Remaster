import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import { EMAIL_LANGUAGES, EmailLanguage } from '../schemas/notification-preference.schema';

/** Sent by the viewer on each session: emails follow the language, and the browser's time zone until one is chosen. */
export class UpdateLocaleDto {
  @IsIn(EMAIL_LANGUAGES)
  language: EmailLanguage;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timeZone?: string;
}
