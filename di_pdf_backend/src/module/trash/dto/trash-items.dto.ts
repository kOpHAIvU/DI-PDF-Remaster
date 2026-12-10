import { ArrayMaxSize, IsArray, IsMongoId, IsOptional } from 'class-validator';

/** Files and top-level folders to restore or delete forever. */
export class TrashItemsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsMongoId({ each: true })
  fileIds: string[] = [];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsMongoId({ each: true })
  folderIds: string[] = [];
}
