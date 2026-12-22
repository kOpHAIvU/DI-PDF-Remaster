import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Put,
  Query,
  Request,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Readable } from 'stream';

import { Public } from '@/common/decorator/customize';
import { AllowAccessToken } from '@/module/access-tokens/access-token.decorator';
import { AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

import { RESOURCE_FIELD, RESOURCE_UPLOAD_OPTIONS, SOCKET_ID_HEADER } from './annotations.constants';
import { AnnotationsService } from './annotations.service';
import { CurrentFile, RequireFileRole } from '../pdf-files/file-access.decorator';
import { FileContext, FileRole } from '../pdf-files/file-access.types';
import { BatchAnnotationsDto } from './dto/batch-annotations.dto';
import { HistoryQueryDto, RestoreHistoryDto } from './dto/history.dto';

/**
 * A file's annotations, one row each (docs/design/pdf-engine-decision.md, section 4). Public routes so share-link
 * guests can read, and link editors can write; `FileAccessGuard` checks the role either way.
 */
@Controller('annotations')
export class AnnotationsController {
  constructor(private readonly annotationsService: AnnotationsService) {}

  @Get(':id')
  @Public()
  @AllowAccessToken(AccessTokenScope.READ)
  @RequireFileRole(FileRole.READ, { allowShareLink: true })
  async list(@CurrentFile() { file }: FileContext) {
    return await this.annotationsService.list(file);
  }

  @Put(':id/batch')
  @Public()
  @RequireFileRole(FileRole.EDIT, { allowShareLink: true })
  async batch(
    @CurrentFile() { file }: FileContext,
    @Body() dto: BatchAnnotationsDto,
    @Request() req: { user?: { _id?: { toString(): string } } },
    @Headers(SOCKET_ID_HEADER) socketId?: string,
  ) {
    return await this.annotationsService.batch(file, dto, req.user?._id?.toString() ?? null, socketId || null);
  }

  /** Owner and Edit only: history shows deleted annotations. */
  @Get(':id/history')
  @Public()
  @RequireFileRole(FileRole.EDIT, { allowShareLink: true })
  async history(@CurrentFile() { file }: FileContext, @Query() query: HistoryQueryDto) {
    return await this.annotationsService.listHistory(file, query);
  }

  @Get(':id/history/:entryId/state')
  @Public()
  @RequireFileRole(FileRole.EDIT, { allowShareLink: true })
  async historyState(@CurrentFile() { file }: FileContext, @Param('entryId') entryId: string) {
    return await this.annotationsService.historyState(file, entryId);
  }

  @Post(':id/history/restore')
  @Public()
  @RequireFileRole(FileRole.EDIT, { allowShareLink: true })
  async restore(
    @CurrentFile() { file }: FileContext,
    @Body() dto: RestoreHistoryDto,
    @Request() req: { user?: { _id?: { toString(): string } } },
  ) {
    return await this.annotationsService.restore(file, dto, req.user?._id?.toString() ?? null);
  }

  @Post(':id/resources')
  @Public()
  @RequireFileRole(FileRole.EDIT, { allowShareLink: true })
  @UseInterceptors(FileInterceptor(RESOURCE_FIELD, RESOURCE_UPLOAD_OPTIONS))
  async uploadResource(@UploadedFile() resource: Express.Multer.File | undefined) {
    return await this.annotationsService.uploadResource(resource);
  }

  @Get(':id/resources/:hash')
  @Public()
  @RequireFileRole(FileRole.READ, { allowShareLink: true })
  async readResource(@CurrentFile() { file }: FileContext, @Param('hash') hash: string) {
    const body = await this.annotationsService.readResource(file, hash);
    return new StreamableFile(body as Readable);
  }
}
