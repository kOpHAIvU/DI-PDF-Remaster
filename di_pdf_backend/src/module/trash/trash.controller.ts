import { Body, Controller, Delete, Get, Post, Request } from '@nestjs/common';

import { AuthenticatedRequest } from '@/common/types/request.types';

import { TrashItemsDto } from './dto/trash-items.dto';
import { TrashService } from './trash.service';

/** The caller's own Trash. Only the owner's items are ever touched. */
@Controller('trash')
export class TrashController {
  constructor(private readonly trashService: TrashService) {}

  @Get()
  list(@Request() req: AuthenticatedRequest) {
    return this.trashService.list(req.user._id);
  }

  @Post('restore')
  restore(@Body() body: TrashItemsDto, @Request() req: AuthenticatedRequest) {
    return this.trashService.restore(req.user._id, body);
  }

  @Delete('items')
  deleteForever(@Body() body: TrashItemsDto, @Request() req: AuthenticatedRequest) {
    return this.trashService.deleteForever(req.user._id, body);
  }

  @Delete()
  empty(@Request() req: AuthenticatedRequest) {
    return this.trashService.empty(req.user._id);
  }
}
