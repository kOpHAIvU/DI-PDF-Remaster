import { IsNotEmpty } from 'class-validator';

export class CreateAnnotationDto {
  @IsNotEmpty()
  pdfId: string;

  @IsNotEmpty()
  xfdf: string;
}
