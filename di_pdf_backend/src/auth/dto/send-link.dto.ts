import { IsEmail } from 'class-validator';

export class SendLinkDto {
  @IsEmail({}, { message: 'gmail must be a valid email' })
  gmail: string;
}
