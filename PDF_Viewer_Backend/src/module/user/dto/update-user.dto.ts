import { PartialType } from '@nestjs/mapped-types';
import { IsOptional } from 'class-validator';

import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(CreateUserDto) {
  @IsOptional()
  gmail: string;

  @IsOptional()
  fullName: string;

  @IsOptional()
  password: string;

  @IsOptional()
  avatar: string;

  //   @IsOptional() //ADMIN, USER
  //   role: string;
}
