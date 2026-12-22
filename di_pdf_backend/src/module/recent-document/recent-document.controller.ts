import { Controller, Get, Post, Body, Param, Delete, Query, Request } from '@nestjs/common';

import { PaginationDto2 } from '@/common/dto/pagination2.dto';
import { AuthenticatedRequest } from '@/common/types/request.types';
import { AllowAccessToken } from '@/module/access-tokens/access-token.decorator';
import { AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

import { RequireFileRole } from '../pdf-files/file-access.decorator';
import { FileRole } from '../pdf-files/file-access.types';
import { CreateRecentDocumentDto } from './dto/create-recent-document.dto';
import { RecentDocumentService } from './recent-document.service';

@Controller('recent-document')
export class RecentDocumentController {
  constructor(private readonly recentDocumentService: RecentDocumentService) {}

  @Post()
  @RequireFileRole(FileRole.READ, { from: { in: 'body', key: 'fileId' } })
  create(@Body() fileId: CreateRecentDocumentDto, @Request() req: AuthenticatedRequest) {
    return this.recentDocumentService.create(fileId.fileId, req.user._id);
  }

  @Get()
  @AllowAccessToken(AccessTokenScope.READ)
  findAll(@Query() page: PaginationDto2, @Request() req: AuthenticatedRequest) {
    return this.recentDocumentService.findAll(page, req?.user?._id);
  }

  /** Removes the file from the caller's Recent list only. */
  @Delete(':fileId')
  remove(@Param('fileId') fileId: string, @Request() req: AuthenticatedRequest) {
    return this.recentDocumentService.remove(fileId, req.user._id);
  }
}
