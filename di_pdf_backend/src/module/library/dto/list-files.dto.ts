import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import { LIST_PAGE_SIZE } from '../library.constants';
import { ListSort, ModifiedWindow, OwnerFilter, SortOrder } from '../library.types';

/** Paging, sort and filter chips of the My documents, Shared with me and Starred lists. */
export class ListFilesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = LIST_PAGE_SIZE;

  @IsOptional()
  @IsIn(['name', 'opened', 'size', 'added', 'modified'])
  sort: ListSort = 'opened';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order: SortOrder = 'desc';

  @IsOptional()
  @IsIn(['7d', '30d', '1y'])
  modified?: ModifiedWindow;

  @IsOptional()
  @IsIn(['any', 'me', 'others'])
  owner?: OwnerFilter;
}
