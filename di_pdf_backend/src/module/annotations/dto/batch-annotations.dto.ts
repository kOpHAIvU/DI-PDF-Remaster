import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { ANNOTATION_ID_MAX_LENGTH, MAX_BATCH_OPS } from '../annotations.constants';

export class StoredAnnotationDto {
  @IsString()
  @MaxLength(ANNOTATION_ID_MAX_LENGTH)
  id: string;

  @IsInt()
  @Min(1)
  page: number;

  @IsDefined()
  data: unknown;

  @IsObject()
  resources: Record<string, string>;

  /** Drawing order on its page, higher in front. Older clients leave it out. */
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  order?: number;
}

export class AnnotationOpDto {
  @IsIn(['upsert', 'delete'])
  type: 'upsert' | 'delete';

  @IsOptional()
  @ValidateNested()
  @Type(() => StoredAnnotationDto)
  annotation?: StoredAnnotationDto;

  @IsOptional()
  @IsString()
  @MaxLength(ANNOTATION_ID_MAX_LENGTH)
  annotationId?: string;

  /** The version the client last saw; 0 for an annotation it created. */
  @IsInt()
  @Min(0)
  baseVersion: number;
}

export class BatchAnnotationsDto {
  @IsArray()
  @ArrayMaxSize(MAX_BATCH_OPS)
  @ValidateNested({ each: true })
  @Type(() => AnnotationOpDto)
  ops: AnnotationOpDto[];
}
