import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { PdfFileDocument } from './../pdf-files/file-access.types';
import { CreateAnnotationDto } from './dto/create-annotation.dto';
import { Annotation } from './schemas/annotation.schema';

@Injectable()
export class AnnotationsService {
  constructor(
    @InjectModel(Annotation.name)
    private annotationModel: Model<Annotation>,
  ) {}

  /**
   * Owner or Edit only (checked by `FileAccessGuard`). Saves the file's XFDF, creating the annotation document if
   * it is missing. (It used to create it with leftover test annotations and cache it in Redis under the file id,
   * the key `getPdf` uses for the download URL.)
   */
  async create(file: PdfFileDocument, createAnnotationDto: CreateAnnotationDto) {
    return await this.annotationModel.findOneAndUpdate(
      { pdfId: file._id },
      { $set: { xfdf: createAnnotationDto.xfdf } },
      { upsert: true, new: true },
    );
  }

  /** Any access (checked by `FileAccessGuard`). */
  async findOne(file: PdfFileDocument) {
    const annotation = await this.annotationModel.findOne({ pdfId: file._id });

    if (!annotation) throw new BadRequestException('Annotation not found!');

    return annotation;
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async remove(file: PdfFileDocument) {
    const pdfId = file._id;
    const annotation = await this.annotationModel.findOne({ pdfId });

    if (!annotation) throw new BadRequestException('Annotation not found!');

    await this.annotationModel.deleteOne({ pdfId });
    return annotation;
  }
}
