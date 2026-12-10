import { IsIn, IsMongoId, IsOptional, IsString, ValidateIf } from 'class-validator';

import { FOLDER_COLORS } from '../library.constants';

import type { FolderColor } from '../library.types';

/** Rename, recolour and/or move. `parentId: null` moves to the root; leaving it out keeps the folder where it is. */
export class UpdateFolderDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(FOLDER_COLORS)
  color?: FolderColor;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsMongoId()
  parentId?: string | null;
}
