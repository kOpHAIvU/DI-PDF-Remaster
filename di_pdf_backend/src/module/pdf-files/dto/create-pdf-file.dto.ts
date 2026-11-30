import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

import { FileType } from '../schemas/pdf-file.schema';

export class CreatePdfFileDto {
  @IsString()
  @IsNotEmpty()
  fileName: string;

  /** Ignored: the server measures the uploaded file itself. Still accepted so existing clients aren't rejected. */
  @IsOptional()
  fileSize?: string;

  @IsOptional()
  @IsEnum(FileType)
  type?: FileType;
}
