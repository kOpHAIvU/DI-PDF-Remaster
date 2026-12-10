import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString } from 'class-validator';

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

  /** The folder to upload into (the uploader's own); omitted for the "My documents" root. */
  @IsOptional()
  @IsMongoId()
  folderId?: string;
}
