import { Transform } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsMongoId, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { MAX_QUERY_LENGTH } from '../search.constants';
import { SearchIn, SearchOwner, SearchSort } from '../search.types';

const toList = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.split(',').filter(Boolean) : Array.isArray(value) ? value : undefined;

export class SearchDto {
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_QUERY_LENGTH)
  q: string;

  /** `in=name,text,notes` (all by default). */
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsIn(['name', 'text', 'notes'], { each: true })
  in?: SearchIn[];

  @IsOptional()
  @IsIn(['any', 'me', 'others'])
  owner?: SearchOwner;

  @IsOptional()
  @IsMongoId()
  folderId?: string;

  @IsOptional()
  @IsIn(['7d', '30d', '1y'])
  modified?: '7d' | '30d' | '1y';

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  starred?: boolean;

  @IsOptional()
  @IsIn(['best', 'modified', 'name'])
  sort?: SearchSort;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  cursor?: string;
}
