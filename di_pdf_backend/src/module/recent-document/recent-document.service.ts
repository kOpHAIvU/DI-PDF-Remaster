import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { PaginationDto2 } from '@/common/dto/pagination2.dto';

import { FILE_NOT_FOUND } from './../pdf-files/pdf-files.constants';
import { PdfFile } from './../pdf-files/schemas/pdf-file.schema';
import { RECENT_FILE_FIELDS } from './recent-document.constants';
import { openedNow } from './recent-document.dates';
import { RecentPage } from './recent-document.types';
import { RecentDocument } from './schemas/recent-document.schema';
import { DocumentItemsService } from '../library/document-items.service';
import { readableFileMatch } from '../library/library-queries';
import { LibraryList, ListFile } from '../library/library.types';

@Injectable()
export class RecentDocumentService {
  constructor(
    @InjectModel(RecentDocument.name)
    private readonly recentDocumentModel: Model<RecentDocument>,
    @InjectModel(PdfFile.name)
    private pdfFileModel: Model<PdfFile>,
    private readonly items: DocumentItemsService,
  ) {}

  /**
   * Access to the file was checked by `FileAccessGuard` (`FileRole.READ`). Creates or bumps the caller's entry in
   * one atomic upsert, so opening the same file twice at once can't race on the unique index.
   */
  async create(fileId: string, userId: Types.ObjectId | string) {
    return await this.recentDocumentModel.findOneAndUpdate(
      { fileId: new Types.ObjectId(fileId), userId: new Types.ObjectId(userId.toString()) },
      { $set: openedNow() },
      { upsert: true, new: true },
    );
  }

  /**
   * The caller's Recent list, last opened first (or oldest first). Entries whose file is in Trash, gone, or that the
   * caller can no longer open (e.g. the owner made it private) are left out but kept, so the file comes back if it is
   * restored or shared again. They're filtered in MongoDB before sorting and paging, so the total and the pages count
   * only what the list shows. An entry without `openedAt` (written before it existed) sorts as the oldest.
   */
  async findAll(paginationDto: PaginationDto2, userId: Types.ObjectId | string): Promise<LibraryList> {
    const { page = 1, limit = 10 } = paginationDto;
    const direction = paginationDto.isDesc === 'false' ? 1 : -1;
    const [result] = await this.recentDocumentModel.aggregate<RecentPage>([
      { $match: { userId: new Types.ObjectId(userId.toString()) } },
      {
        $lookup: {
          from: this.pdfFileModel.collection.name,
          let: { fid: '$fileId' },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$fid'] }, ...readableFileMatch(userId.toString()) } },
            { $project: { _id: 1 } },
          ],
          as: 'visible',
        },
      },
      { $match: { 'visible.0': { $exists: true } } },
      {
        $facet: {
          entries: [
            { $sort: { openedAt: direction, _id: direction } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $project: { fileId: 1, openedAt: 1 } },
          ],
          total: [{ $count: 'count' }],
        },
      },
    ]);
    const entries = result?.entries ?? [];
    const totalRecords = result?.total[0]?.count ?? 0;

    const files = await this.pdfFileModel
      .find({ _id: { $in: entries.map((entry) => entry.fileId) } })
      .select(RECENT_FILE_FIELDS)
      .lean<(ListFile & { trashedAt?: Date | null })[]>();
    const filesById = new Map(files.map((file) => [file._id.toString(), file]));
    const openedAt = new Map(entries.map((entry) => [entry.fileId?.toString(), entry.openedAt]));

    // Same rule again on the loaded files, in case one changed between the two queries.
    const ordered = entries.flatMap((entry) => filesById.get(entry.fileId?.toString()) ?? []);
    const rows = this.items.readableRows(ordered, userId.toString(), (file) => openedAt.get(file._id.toString()));
    const items = await this.items.toItems(rows, userId.toString());

    return { items, totalRecords, totalPages: Math.ceil(totalRecords / limit) };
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
