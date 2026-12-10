import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { MERGE_MAX_FILES, MERGE_MIN_FILES, MERGE_NAME_MAX_LENGTH } from '../pdf-files.constants';

/** One input of a merge, in output order: a file the caller can open, or an uploaded file by its index. */
export class MergePartDto {
  @IsIn(['file', 'upload'])
  source: 'file' | 'upload';

  @ValidateIf((part: MergePartDto) => part.source === 'file')
  @IsMongoId()
  fileId?: string;

  /** The share-link token, when the file was opened through a link. */
  @IsOptional()
  @IsString()
  @MaxLength(128)
  shared?: string;

  @ValidateIf((part: MergePartDto) => part.source === 'upload')
  @IsInt()
  @Min(0)
  index?: number;

  /** `1-3, 5, 8-`; all pages when left out. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  pages?: string;
}

/** The `plan` field of `POST /pdf-files/merge` (JSON). */
export class MergePlanDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(MERGE_NAME_MAX_LENGTH)
  name: string;

  @IsArray()
  @ArrayMinSize(MERGE_MIN_FILES)
  @ArrayMaxSize(MERGE_MAX_FILES)
  @ValidateNested({ each: true })
  @Type(() => MergePartDto)
  parts: MergePartDto[];
}

/** The multipart body of `POST /pdf-files/merge`: the plan as JSON text (the files ride as `files`). */
export class MergeRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20_000)
  plan: string;
}
