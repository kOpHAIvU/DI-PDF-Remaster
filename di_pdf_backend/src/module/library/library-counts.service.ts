import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { sharedWithMeMatch } from './library-queries';
import { LibraryCounts } from './library.types';
import { Folder } from './schemas/folder.schema';
import { StarsService } from './stars.service';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

/**
 * The sidebar's badges. Each count uses the same rule as its page, so a badge always matches the page it opens:
 * My documents (your files not in Trash), Shared with me, Starred (files you can still open), Trash (top-level items).
 */
@Injectable()
export class LibraryCountsService {
  constructor(
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    @InjectModel(Folder.name) private readonly folderModel: Model<Folder>,
    private readonly stars: StarsService,
  ) {}

  async counts(userId: string): Promise<LibraryCounts> {
    const ownerId = new Types.ObjectId(userId);
    const [myFiles, shared, starred, trashedFiles, trashedFolders] = await Promise.all([
      this.pdfFileModel.countDocuments({ ownerId, trashedAt: null }),
      this.pdfFileModel.countDocuments({ ...sharedWithMeMatch(userId), trashedAt: null }),
      this.stars.countVisible(userId),
      this.pdfFileModel.countDocuments({ ownerId, trashedAt: { $ne: null }, trashedWith: null }),
      this.folderModel.countDocuments({ ownerId, trashedAt: { $ne: null }, $expr: { $eq: ['$trashedWith', '$_id'] } }),
    ]);
    return { myFiles, shared, starred, trash: trashedFiles + trashedFolders };
  }
}
