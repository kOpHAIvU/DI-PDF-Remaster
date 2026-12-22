import { Controller, Get, Request } from '@nestjs/common';

import { LibraryCountsService } from './library-counts.service';

@Controller('library')
export class LibraryController {
  constructor(private readonly counts: LibraryCountsService) {}

  @Get('counts')
  getCounts(@Request() req) {
    return this.counts.counts(req.user._id);
  }
}
