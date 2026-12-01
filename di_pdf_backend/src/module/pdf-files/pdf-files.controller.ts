import { Controller, Get, Post, Body, Patch, Delete, UseInterceptors, UploadedFile, Request } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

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
import { PdfFilesService } from './pdf-files.service';
import { PDF_UPLOAD_OPTIONS } from './pdf-upload';
@Controller('pdf-files')
export class PdfFilesController {
  constructor(private readonly pdfFilesService: PdfFilesService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', PDF_UPLOAD_OPTIONS))
  async uploadPdf(@UploadedFile() file: Express.Multer.File, @Request() req, @Body() body: CreatePdfFileDto) {
    return await this.pdfFilesService.uploadPdf(file, req.user._id, body);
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
  @Patch(':id')
  @RequireFileRole(FileRole.OWNER)
  async renameFile(@CurrentFile() { file }: FileContext, @Body() body: RenamePdfFileDto) {
    return await this.pdfFilesService.renameFile(file, body.fileName);
  }

  @Delete(':id')
  @RequireFileRole(FileRole.OWNER)
  async deleteFile(@CurrentFile() { file }: FileContext) {
    return await this.pdfFilesService.deleteFile(file);
  }
}
