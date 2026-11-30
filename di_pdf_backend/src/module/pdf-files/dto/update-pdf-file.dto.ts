import { PartialType } from '@nestjs/mapped-types';
import { IsNotEmpty } from 'class-validator';
import { ObjectId } from 'mongoose';

import { CreatePdfFileDto } from './create-pdf-file.dto';

export class UpdatePdfFileDto extends PartialType(CreatePdfFileDto) {
  @IsNotEmpty()
  fileName: string;

  @IsNotEmpty()
  fileSize: number;

  @IsNotEmpty()
  ownerId: ObjectId;

  @IsNotEmpty()
  storagePath: string;
}
