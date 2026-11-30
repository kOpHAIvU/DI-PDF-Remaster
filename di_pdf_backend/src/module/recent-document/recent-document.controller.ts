import { Controller, Get, Post, Body, Patch, Param, Delete, Query, Request } from '@nestjs/common';

import { PaginationDto2 } from '@/common/dto/pagination2.dto';

import { RequireFileRole } from '../pdf-files/file-access.decorator';
import { FileRole } from '../pdf-files/file-access.types';
import { CreateRecentDocumentDto } from './dto/create-recent-document.dto';
import { UpdateRecentDocumentDto } from './dto/update-recent-document.dto';
import { RecentDocumentService } from './recent-document.service';

@Controller('recent-document')
export class RecentDocumentController {
  constructor(private readonly recentDocumentService: RecentDocumentService) {}

  @Post()
  @RequireFileRole(FileRole.READ, { from: { in: 'body', key: 'fileId' } })
  create(@Body() fileId: CreateRecentDocumentDto, @Request() req) {
    return this.recentDocumentService.create(fileId.fileId, req.user._id);
  }

  @Get()
  findAll(@Query() page: PaginationDto2, @Request() req) {
    return this.recentDocumentService.findAll(page, req?.user?._id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.recentDocumentService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateRecentDocumentDto: UpdateRecentDocumentDto) {
    return this.recentDocumentService.update(+id, updateRecentDocumentDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.recentDocumentService.remove(+id);
  }
}
