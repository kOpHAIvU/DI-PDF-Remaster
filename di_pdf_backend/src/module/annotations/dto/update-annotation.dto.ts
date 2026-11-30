import { PartialType } from '@nestjs/mapped-types';
import { IsNotEmpty } from 'class-validator';

import { CreateAnnotationDto } from './create-annotation.dto';

export class UpdateAnnotationDto extends PartialType(CreateAnnotationDto) {
  @IsNotEmpty()
  pdfId: string;

  @IsNotEmpty()
  xfdf: string;
}
