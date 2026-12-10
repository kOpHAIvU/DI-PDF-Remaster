import { Type } from 'class-transformer';
import { IsInt, IsMongoId, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { HISTORY_MAX_LIMIT } from '../annotations.constants';

/** `GET /annotations/:id/history?cursor=&limit=`. */
export class HistoryQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(HISTORY_MAX_LIMIT)
  limit?: number;
}

/** `POST /annotations/:id/history/restore`: a whole version (`entryId`) or one annotation (`revisionId`). */
export class RestoreHistoryDto {
  @IsOptional()
  @IsMongoId()
  entryId?: string;

  @IsOptional()
  @IsMongoId()
  revisionId?: string;
}
