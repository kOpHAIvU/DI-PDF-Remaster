import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { DocumentItemsService } from './document-items.service';
import { LIST_FILE_FIELDS } from './library.constants';
import { LibraryList, ListFile, ListQuery } from './library.types';
import { Star } from './schemas/star.schema';
import { PdfFileDocument } from '../pdf-files/file-access.types';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { SearchIndexQueue } from '../search/search-queue.service';

/** Per-person stars (docs/find-and-organize-documents.md, section 3). Starring needs read access to the file. */
@Injectable()
export class StarsService {
  constructor(
    @InjectModel(Star.name) private readonly starModel: Model<Star>,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    private readonly items: DocumentItemsService,
    private readonly searchQueue: SearchIndexQueue,
  ) {}

  /** Idempotent. Read access was checked by `FileAccessGuard`. */
  async star(file: PdfFileDocument, userId: string) {
    await this.starModel.updateOne(
      { userId: new Types.ObjectId(userId), fileId: file._id },
      { $setOnInsert: { userId: new Types.ObjectId(userId), fileId: file._id } },
      { upsert: true },
    );
    this.searchQueue.publish('file.upsert', [file._id]);
    return { starred: true };
  }

  /** Idempotent. Unstarring only needs the star itself, so a file you lost access to can still be cleaned up. */
  async unstar(fileId: string, userId: string) {
    if (Types.ObjectId.isValid(fileId)) {
      await this.starModel.deleteOne({ userId: new Types.ObjectId(userId), fileId: new Types.ObjectId(fileId) });
      this.searchQueue.publish('file.upsert', [fileId]);
    }
    return { starred: false };
  }

  /** These people lost access to the file: their stars go, like their Recent entries. */
  async removeForUsers(fileId: Types.ObjectId | string, userIds: (Types.ObjectId | string)[]) {
    if (userIds.length === 0) return;
    await this.starModel.deleteMany({
      fileId: new Types.ObjectId(fileId.toString()),
      userId: { $in: userIds.map((id) => new Types.ObjectId(id.toString())) },
    });
  }

  /** Everyone but the owner lost access (the file went private). */
  async removeAllExcept(fileId: Types.ObjectId | string, ownerId: Types.ObjectId | string) {
    await this.starModel.deleteMany({
      fileId: new Types.ObjectId(fileId.toString()),
      userId: { $ne: new Types.ObjectId(ownerId.toString()) },
    });
  }

  /** The file was deleted forever. */
  async removeForFile(fileId: Types.ObjectId | string) {
    await this.starModel.deleteMany({ fileId: new Types.ObjectId(fileId.toString()) });
  }

  /** Who starred the file, for the search index. */
  /** Starred files the caller can still open (not in Trash, still shared): the Starred total and its badge. */
  async countVisible(userId: string): Promise<number> {
    const stars = await this.starModel
      .find({ userId: new Types.ObjectId(userId) })
      .select('fileId')
      .lean();
    if (stars.length === 0) return 0;
    const files = await this.pdfFileModel
      .find({ _id: { $in: stars.map((star) => star.fileId) } })
      .select({ ...LIST_FILE_FIELDS, trashedAt: 1 })
      .lean<(ListFile & { trashedAt: Date | null })[]>();
    return this.items.readableRows(files, userId, () => null).length;
  }

  async starredBy(fileId: Types.ObjectId | string) {
    const stars = await this.starModel
      .find({ fileId: new Types.ObjectId(fileId.toString()) })
      .select('userId')
      .lean();
    return stars.map((star) => star.userId.toString());
  }

  /**
   * The Starred page: most recently starred first. Files in Trash or that the caller can no longer open are left out
   * (their star stays until access is removed, so a file in Trash comes back starred when restored).
   */
  async list(userId: string, query: ListQuery): Promise<LibraryList> {
    const me = new Types.ObjectId(userId);
    const [stars, starCount, totalRecords] = await Promise.all([
      this.starModel
        .find({ userId: me })
        .sort({ createdAt: -1, _id: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      this.starModel.countDocuments({ userId: me }),
      // What the page and the sidebar badge show: only stars on files the caller can still open.
      this.countVisible(userId),
    ]);
    const files = await this.pdfFileModel
      .find({ _id: { $in: stars.map((star) => star.fileId) } })
      .select({ ...LIST_FILE_FIELDS, trashedAt: 1 })
      .lean<(ListFile & { trashedAt: Date | null })[]>();
    const byId = new Map(files.map((file) => [file._id.toString(), file]));
    const ordered = stars.flatMap((star) => byId.get(star.fileId.toString()) ?? []);
    const filtered = ordered.filter((file) => {
      if (query.owner === 'me') return file.ownerId?.toString() === userId;
      if (query.owner === 'others') return file.ownerId?.toString() !== userId;
      return true;
    });
    const rows = this.items.readableRows(filtered, userId, () => null);

    return {
      items: await this.items.toItems(rows, userId),
      totalRecords,
      // Paging walks every star, hidden ones included, so the page count comes from all of them.
      totalPages: Math.ceil(starCount / query.limit),
    };
  }
}
