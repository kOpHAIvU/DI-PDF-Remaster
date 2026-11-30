import { IsNotEmpty } from 'class-validator';

export class GoogleUserDto {
  @IsNotEmpty()
  gmail: string;

  @IsNotEmpty()
  fullName: string;
}
