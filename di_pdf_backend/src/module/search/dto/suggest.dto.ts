import { IsString, MaxLength, MinLength } from 'class-validator';

import { MAX_QUERY_LENGTH } from '../search.constants';

export class SuggestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_QUERY_LENGTH)
  q: string;
}
