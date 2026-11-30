import { Controller, Get, Post, Body, Patch, Delete, UseInterceptors, UploadedFile, Request } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { Public } from '@/common/decorator/customize';

import { AddLinkPermissionDto } from './dto/add-link-permission.dto';
import { AddUserPermissionDto } from './dto/add-user-permission.dto';
import { CreatePdfFileDto } from './dto/create-pdf-file.dto';
import { DeleteLinkPermissionDto } from './dto/delete-link-permisson.dto';
import { DeleteUserPermissionDto } from './dto/delete-user-permisson.dto';
import { IsPublicDto } from './dto/is-public.dto';
import { CurrentFile, RequireFileRole } from './file-access.decorator';
import { FileContext, FileRole } from './file-access.types';
import { PdfFilesService } from './pdf-files.service';
@Controller('pdf-files')
export class PdfFilesController {
  constructor(private readonly pdfFilesService: PdfFilesService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      // limits: {
      //   fileSize: 20 * 1024 * 1024,
      // },
      // storage: diskStorage({
      //   filename: (req, file, cb) => {
      //     cb(null, file.originalname);
      //   },
      // }),
      // fileFilter: (req, file, cb) => {
      //   console.log(`Uploading file: ${file.filename}, size limit: 20MB`);
      //   cb(null, true);
      // },
    }),
  )
  async uploadPdf(@UploadedFile() file: Express.Multer.File, @Request() req, @Body() fileSize: CreatePdfFileDto) {
    return await this.pdfFilesService.uploadPdf(file, req.user._id, fileSize);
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
}
