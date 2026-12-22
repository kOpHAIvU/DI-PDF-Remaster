import { Controller, Get, Query, Request } from '@nestjs/common';

import { AuthenticatedRequest } from '@/common/types/request.types';

import { SearchDto } from './dto/search.dto';
import { SuggestDto } from './dto/suggest.dto';
import { RateLimit } from './search-rate-limit.decorator';
import { SEARCH_RATE_LIMIT, SUGGEST_RATE_LIMIT } from './search.constants';
import { SearchService } from './search.service';

/** Signed-in users only (the global JWT guard): guests can't search. */
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @RateLimit('search', SEARCH_RATE_LIMIT)
  search(@Query() query: SearchDto, @Request() req: AuthenticatedRequest) {
    return this.searchService.search(req.user._id, query);
  }

  @Get('suggest')
  @RateLimit('suggest', SUGGEST_RATE_LIMIT)
  suggest(@Query() query: SuggestDto, @Request() req: AuthenticatedRequest) {
    return this.searchService.suggest(req.user._id, query.q);
  }
}
