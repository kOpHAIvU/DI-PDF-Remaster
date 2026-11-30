import { Controller, Get, Post, Body, Delete } from '@nestjs/common';

import { AnnotationsService } from './annotations.service';
import { CurrentFile, RequireFileRole } from '../pdf-files/file-access.decorator';
import { FileContext, FileRole } from '../pdf-files/file-access.types';
import { CreateAnnotationDto } from './dto/create-annotation.dto';

@Controller('annotations')
export class AnnotationsController {
  constructor(private readonly annotationsService: AnnotationsService) {}

  @Post()
  @RequireFileRole(FileRole.EDIT, { from: { in: 'body', key: 'pdfId' } })
  async create(@CurrentFile() { file }: FileContext, @Body() createAnnotationDto: CreateAnnotationDto) {
    return await this.annotationsService.create(file, createAnnotationDto);
  }

  @Get(':id')
  @RequireFileRole(FileRole.READ)
  async findOne(@CurrentFile() { file }: FileContext) {
    return await this.annotationsService.findOne(file);
  }

  @Delete(':id')
  @RequireFileRole(FileRole.OWNER)
  async remove(@CurrentFile() { file }: FileContext) {
    return await this.annotationsService.remove(file);
  }
}
