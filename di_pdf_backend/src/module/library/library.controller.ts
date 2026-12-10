import { Controller, Get, Request } from '@nestjs/common';

import { LibraryCountsService } from './library-counts.service';

/** Library-wide data for the Dashboard shell. */
@Controller('library')
export class LibraryController {
  constructor(private readonly counts: LibraryCountsService) {}

  /** The sidebar's badges: `{ myFiles, shared, starred, trash }`. */
  @Get('counts')
  getCounts(@Request() req) {
    return this.counts.counts(req.user._id);
  }
}
