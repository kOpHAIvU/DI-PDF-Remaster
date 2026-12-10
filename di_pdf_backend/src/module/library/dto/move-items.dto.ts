import { ArrayMaxSize, IsArray, IsMongoId, IsOptional, ValidateIf } from 'class-validator';

/** `PATCH /pdf-files/move`: all or nothing. `targetFolderId: null` is the "My documents" root. */
export class MoveItemsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsMongoId({ each: true })
  fileIds: string[] = [];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsMongoId({ each: true })
  folderIds: string[] = [];

  @ValidateIf((_, value) => value !== null)
  @IsMongoId()
  targetFolderId: string | null;
}
