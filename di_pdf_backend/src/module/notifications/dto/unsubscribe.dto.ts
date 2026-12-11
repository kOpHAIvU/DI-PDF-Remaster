import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * `POST /notifications/unsubscribe`. The token comes in the body (the viewer's unsubscribe page) or the query (a mail
 * app's one-click POST, RFC 8058, whose form body is `List-Unsubscribe=One-Click`).
 */
export class UnsubscribeDto {
  @IsOptional()
  @IsString()
  @MaxLength(512)
  token?: string;

  @IsOptional()
  @IsIn(['One-Click'])
  'List-Unsubscribe'?: string;
}

export class UnsubscribeQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(512)
  token?: string;
}
