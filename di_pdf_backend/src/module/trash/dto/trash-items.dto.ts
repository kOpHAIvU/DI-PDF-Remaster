import { ArrayMaxSize, IsArray, IsMongoId, IsOptional } from 'class-validator';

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
