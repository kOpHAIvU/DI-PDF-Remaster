import { IsUUID } from 'class-validator';

export class ResendActivationDto {
  @IsUUID('4', { message: 'codeId must be a valid activation code' })
  codeId: string;
}
