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
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';

import { Public } from '@/common/decorator/customize';

import { AddLinkPermissionDto } from './dto/add-link-permission.dto';
import { AddUserPermissionDto } from './dto/add-user-permission.dto';
import { CreatePdfFileDto } from './dto/create-pdf-file.dto';
import { DeleteLinkPermissionDto } from './dto/delete-link-permisson.dto';
import { DeleteUserPermissionDto } from './dto/delete-user-permisson.dto';
import { IsPublicDto } from './dto/is-public.dto';
import { RenamePdfFileDto } from './dto/rename-pdf-file.dto';
import { CurrentFile, RequireFileRole } from './file-access.decorator';
import { FileContext, FileRole } from './file-access.types';
import { THUMBNAIL_FIELD } from './pdf-files.constants';
import { PdfFilesService } from './pdf-files.service';
import { PdfUploadFiles } from './pdf-files.types';
import { PDF_UPLOAD_FIELDS, PDF_UPLOAD_OPTIONS, THUMBNAIL_UPLOAD_OPTIONS } from './pdf-upload';
@Controller('pdf-files')
export class PdfFilesController {
  constructor(private readonly pdfFilesService: PdfFilesService) {}

  @Post('upload')
  @UseInterceptors(FileFieldsInterceptor(PDF_UPLOAD_FIELDS, PDF_UPLOAD_OPTIONS))
  async uploadPdf(@UploadedFiles() files: PdfUploadFiles | undefined, @Request() req, @Body() body: CreatePdfFileDto) {
    return await this.pdfFilesService.uploadPdf(files?.file?.[0], req.user._id, body, files?.thumbnail?.[0]);
  }

  @Get(':id')
  @Public()
  @RequireFileRole(FileRole.READ, { allowShareLink: true })
  async getPdf(@CurrentFile() fileContext: FileContext, @Request() req) {
    return await this.pdfFilesService.getPdf(fileContext, req?.user?._id);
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
    @Request() req,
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
  /** The share dialog's data, for the Dashboard. Doesn't count as opening the file. */
  @Get(':id/sharing')
  @RequireFileRole(FileRole.OWNER)
  getSharing(@CurrentFile() { file }: FileContext) {
    return this.pdfFilesService.getSharing(file);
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

  @Delete(':id')
  @RequireFileRole(FileRole.OWNER)
  async deleteFile(@CurrentFile() { file }: FileContext) {
    return await this.pdfFilesService.deleteFile(file);
  }
}
