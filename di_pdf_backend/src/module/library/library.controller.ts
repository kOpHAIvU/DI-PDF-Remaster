import { Controller, Get, Request } from '@nestjs/common';

import { AuthenticatedRequest } from '@/common/types/request.types';

import { LibraryCountsService } from './library-counts.service';

@Controller('library')
export class LibraryController {
  constructor(private readonly counts: LibraryCountsService) {}

  @Get('counts')
  getCounts(@Request() req: AuthenticatedRequest) {
    return this.counts.counts(req.user._id);
  }
}
