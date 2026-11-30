import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { PaginationDto2 } from '@/common/dto/pagination2.dto';

import { FILE_NOT_FOUND } from './../pdf-files/pdf-files.constants';
import { PdfFile } from './../pdf-files/schemas/pdf-file.schema';
import { RecentDocument } from './schemas/recent-document.schema';
import { User } from '../user/schemas/user.schema';

@Injectable()
export class RecentDocumentService {
  constructor(
    @InjectModel(RecentDocument.name)
    private readonly recentDocumentModel: Model<RecentDocument>,
    @InjectModel(PdfFile.name)
    private pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) {}

  /** Access to the file was checked by `FileAccessGuard` (`FileRole.READ`). */
  async create(fileId: string, userId: Types.ObjectId) {
    const recentDoc = await this.recentDocumentModel.findOne({
      fileId: fileId,
      userId,
    });
    console.log(recentDoc);

    const newDate = new Date();
    if (recentDoc) {
      recentDoc.date = newDate.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
      await recentDoc.save();
      return recentDoc;
    } else {
      const newRecent = await this.recentDocumentModel.create({
        fileId,
        userId,
        date: newDate.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
      });

      return newRecent;
    }
  }

  parseCustomDate(str: string): Date {
    const [timePart, datePart] = str.split(' ');
    const [hh, mm, ss] = timePart.split(':').map(Number);
    const [dd, MM, yyyy] = datePart.split('/').map(Number);
    return new Date(yyyy, MM - 1, dd, hh, mm, ss);
  }

  async findAll(paginationDto: PaginationDto2, userId: Types.ObjectId | string) {
    const { page = 1, limit = 10 } = paginationDto;
    const skip = (page - 1) * limit;

    const user = await this.userModel.findById(userId);
    if (!user) throw new BadRequestException('User not found.');

    const allDocs = await this.recentDocumentModel.find({ userId });

    const sortedDocs = [...allDocs].sort((a, b) => {
      const dateA = this.parseCustomDate(a.date);
      const dateB = this.parseCustomDate(b.date);
      return paginationDto.isDesc === 'true' ? dateB.getTime() - dateA.getTime() : dateA.getTime() - dateB.getTime();
    });

    const paginatedDocs = sortedDocs.slice(skip, skip + limit);

    const dataPromises = paginatedDocs.map(async (recentDoc) => {
      const pdfFile = await this.pdfFileModel.findById(recentDoc.fileId);
      const owner = await this.userModel.findById(pdfFile?.ownerId);
      return {
        recent: recentDoc,
        pdf: pdfFile,
        user: owner,
      };
    });

    // Skip entries whose file no longer exists, so the list never has a row without a file.
    const returnData = (await Promise.all(dataPromises)).filter((row) => row.pdf);
    const total = allDocs.length;

    return {
      returnData,
      totalRecords: total,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Removes the file from the caller's own Recent list. The file, its sharing and other people's lists are untouched,
   * and opening the file again puts it back.
   */
  async remove(fileId: string, userId: Types.ObjectId | string) {
    if (!Types.ObjectId.isValid(fileId)) throw new NotFoundException(FILE_NOT_FOUND);

    const { deletedCount } = await this.recentDocumentModel.deleteOne({
      fileId: new Types.ObjectId(fileId),
      userId: new Types.ObjectId(userId.toString()),
    });
    return { removed: deletedCount > 0 };
  }
}
