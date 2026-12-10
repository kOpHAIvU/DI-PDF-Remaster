import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';

import { RATE_LIMIT_METADATA } from './search-rate-limit.constants';
import { SearchRateLimitGuard } from './search-rate-limit.guard';
import { RateLimitRule } from './search-rate-limit.types';

export const RateLimit = (name: string, limit: number) =>
  applyDecorators(
    SetMetadata(RATE_LIMIT_METADATA, { name, limit } satisfies RateLimitRule),
    UseGuards(SearchRateLimitGuard),
  );
