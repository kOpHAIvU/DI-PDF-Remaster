import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Patch,
  Delete,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  Request,
  Param,
  Query,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';

import { Public } from '@/common/decorator/customize';
import { AuthenticatedRequest, PublicRequest } from '@/common/types/request.types';
import { AllowAccessToken } from '@/module/access-tokens/access-token.decorator';
import { AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

import { AddLinkPermissionDto } from './dto/add-link-permission.dto';
import { AddUserPermissionDto } from './dto/add-user-permission.dto';
import { CreatePdfFileDto } from './dto/create-pdf-file.dto';
import { DeleteLinkPermissionDto } from './dto/delete-link-permisson.dto';
import { DeleteUserPermissionDto } from './dto/delete-user-permisson.dto';
import { IsPublicDto } from './dto/is-public.dto';
import { MergeRequestDto } from './dto/merge-pdf.dto';
import { RenamePdfFileDto } from './dto/rename-pdf-file.dto';
import { CurrentFile, RequireFileRole } from './file-access.decorator';
import { FileContext, FileRole } from './file-access.types';
import { MERGE_FILES_FIELD, MERGE_MAX_FILES, THUMBNAIL_FIELD } from './pdf-files.constants';
import { PdfFilesService } from './pdf-files.service';
import { PdfUploadFiles } from './pdf-files.types';
import { MERGE_UPLOAD_OPTIONS } from './pdf-merge';
import { PDF_UPLOAD_FIELDS, PDF_UPLOAD_OPTIONS, THUMBNAIL_UPLOAD_OPTIONS } from './pdf-upload';
import { ListFilesDto } from '../library/dto/list-files.dto';
import { MoveItemsDto } from '../library/dto/move-items.dto';
@Controller('pdf-files')
export class PdfFilesController {
  constructor(private readonly pdfFilesService: PdfFilesService) {}

  @Post('upload')
  @UseInterceptors(FileFieldsInterceptor(PDF_UPLOAD_FIELDS, PDF_UPLOAD_OPTIONS))
  async uploadPdf(
    @UploadedFiles() files: PdfUploadFiles | undefined,
    @Request() req: AuthenticatedRequest,
    @Body() body: CreatePdfFileDto,
  ) {
    return await this.pdfFilesService.uploadPdf(files?.file?.[0], req.user._id, body, files?.thumbnail?.[0]);
  }

  /**
   * Combines 2–10 PDFs into a new file the caller owns (docs/design/merge-pdf-spec.md). `plan` is JSON
   * (`MergePlanDto`); files from the computer ride as `files` and the plan names them by index.
   */
  @Post('merge')
  @UseInterceptors(FilesInterceptor(MERGE_FILES_FIELD, MERGE_MAX_FILES, MERGE_UPLOAD_OPTIONS))
  async mergePdfs(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Request() req: AuthenticatedRequest,
    @Body() body: MergeRequestDto,
  ) {
    return await this.pdfFilesService.mergePdfs(req.user._id, body.plan, files ?? []);
  }

  /** Files other people shared with the caller. Declared before `:id` so it isn't read as a file id. */
  @Get('shared')
  @AllowAccessToken(AccessTokenScope.READ)
  listShared(@Query() query: ListFilesDto, @Request() req: AuthenticatedRequest) {
    return this.pdfFilesService.listShared(req.user._id, query);
  }

  @Get('starred')
  @AllowAccessToken(AccessTokenScope.READ)
  listStarred(@Query() query: ListFilesDto, @Request() req: AuthenticatedRequest) {
    return this.pdfFilesService.listStarred(req.user._id, query);
  }

  /** Moves the caller's files and folders into a folder (`targetFolderId: null` for the root), all or nothing. */
  @Patch('move')
  moveItems(@Body() body: MoveItemsDto, @Request() req: AuthenticatedRequest) {
    return this.pdfFilesService.moveItems(req.user._id, body);
  }

  @Get(':id')
  @Public()
  @RequireFileRole(FileRole.READ, { allowShareLink: true })
  async getPdf(@CurrentFile() fileContext: FileContext, @Request() req: PublicRequest) {
    return await this.pdfFilesService.getPdf(fileContext, req.user?._id);
  }

  @Patch('public')
  @RequireFileRole(FileRole.OWNER, { from: { in: 'body', key: 'fileId' } })
  async setIsPublic(@CurrentFile() { file }: FileContext, @Body() body: IsPublicDto) {
    return await this.pdfFilesService.setIsPublic(file, body.isPublic);
  }

  @Post('add-user-permission')
  @RequireFileRole(FileRole.OWNER, { from: { in: 'body', key: 'fileId' } })
  async addUserPermission(
    @CurrentFile() { file }: FileContext,
    @Request() req: AuthenticatedRequest,
    @Body() userPermission: AddUserPermissionDto,
  ) {
    return await this.pdfFilesService.addUserPermission(file, req.user._id, userPermission);
  }

  @Post('add-link-permission')
  @RequireFileRole(FileRole.OWNER, { from: { in: 'body', key: 'fileId' } })
  async addLinkPermission(@CurrentFile() { file }: FileContext, @Body() addLinkPermission: AddLinkPermissionDto) {
    return await this.pdfFilesService.addLinkPermission(file, addLinkPermission.access);
  }

  @Delete('delete-user-permission')
  @RequireFileRole(FileRole.OWNER, { from: { in: 'body', key: 'fileId' } })
  async removeUserPermission(@CurrentFile() { file }: FileContext, @Body() body: DeleteUserPermissionDto) {
    return await this.pdfFilesService.removeUserPermission(file, body.userId);
  }

  @Delete('delete-link-permission')
  @RequireFileRole(FileRole.OWNER, { from: { in: 'body', key: 'fileId' } })
  async removeLinkPermission(@CurrentFile() { file }: FileContext, @Body() body: DeleteLinkPermissionDto) {
    return await this.pdfFilesService.removeLinkPermission(file, body.token);
  }

  // `:id` routes stay last so they never catch `public`, `delete-user-permission`, … above.
  /**
   * The file's name and a download URL, for the MCP server. Unlike `GET :id` it doesn't move the file up Recent or
   * tell the owner it was opened, and it takes no share link (docs/design/mcp-server-design.md, section 4).
   */
  @Get(':id/content')
  @AllowAccessToken(AccessTokenScope.READ)
  @RequireFileRole(FileRole.READ)
  getContent(@CurrentFile() fileContext: FileContext) {
    return this.pdfFilesService.getContent(fileContext);
  }

  /** The share dialog's data, for the Dashboard. Doesn't count as opening the file. */
  @Get(':id/sharing')
  @RequireFileRole(FileRole.OWNER)
  getSharing(@CurrentFile() { file }: FileContext) {
    return this.pdfFilesService.getSharing(file);
  }

  @Get(':id/people')
  @RequireFileRole(FileRole.READ)
  getPeople(@CurrentFile() { file }: FileContext) {
    return this.pdfFilesService.people(file);
  }

  @Patch(':id')
  @RequireFileRole(FileRole.OWNER)
  async renameFile(@CurrentFile() { file }: FileContext, @Body() body: RenamePdfFileDto) {
    return await this.pdfFilesService.renameFile(file, body.fileName);
  }

  /** Backfills the first-page preview, rendered by the viewer of an Owner or Edit user. */
  @Put(':id/thumbnail')
  @RequireFileRole(FileRole.EDIT)
  @UseInterceptors(FileInterceptor(THUMBNAIL_FIELD, THUMBNAIL_UPLOAD_OPTIONS))
  async setThumbnail(@CurrentFile() { file }: FileContext, @UploadedFile() thumbnail: Express.Multer.File | undefined) {
    return await this.pdfFilesService.setThumbnail(file, thumbnail);
  }

  @Put(':id/star')
  @RequireFileRole(FileRole.READ)
  star(@CurrentFile() { file }: FileContext, @Request() req: AuthenticatedRequest) {
    return this.pdfFilesService.star(file, req.user._id);
  }

  /** Only touches the caller's own star, so it needs no access to the file. */
  @Delete(':id/star')
  unstar(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.pdfFilesService.unstar(id, req.user._id);
  }

  /** Moves the file to Trash. Deleting forever happens from Trash (`DELETE /trash/items`). */
  @Delete(':id')
  @RequireFileRole(FileRole.OWNER)
  async trashFile(@CurrentFile() { file }: FileContext) {
    return await this.pdfFilesService.trashFile(file);
  }
}
