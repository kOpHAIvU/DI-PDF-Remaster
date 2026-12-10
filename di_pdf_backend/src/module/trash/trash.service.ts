import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';

import { TrashItemsDto } from './dto/trash-items.dto';
import { DAY_MS, PURGE_BATCH_SIZE, PURGE_CRON, TRASH_RETENTION_DAYS } from './trash.constants';
import { RestoredItem, TrashItem } from './trash.types';
import { folderNameKey, nextFreeName, planFolderMove } from '../library/folder-rules';
import { FoldersService } from '../library/folders.service';
import { FolderLike } from '../library/library.types';
import { Folder } from '../library/schemas/folder.schema';
import { PdfFilesService } from '../pdf-files/pdf-files.service';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { SearchIndexQueue } from '../search/search-queue.service';

/**
 * The Trash page, restore, delete forever and the 30-day purge (docs/find-and-organize-documents.md, section 4).
 * A folder in the list is one that was trashed itself (`trashedWith` is its own id); what went with it is restored or
 * deleted with it.
 */
@Injectable()
export class TrashService {
  private readonly logger = new Logger(TrashService.name);

  constructor(
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    @InjectModel(Folder.name) private readonly folderModel: Model<Folder>,
    private readonly pdfFilesService: PdfFilesService,
    private readonly foldersService: FoldersService,
    private readonly searchQueue: SearchIndexQueue,
  ) {}

  async list(userId: string): Promise<TrashItem[]> {
    const ownerId = new Types.ObjectId(userId);
    const [files, folders] = await Promise.all([
      this.pdfFileModel
        .find({ ownerId, trashedAt: { $ne: null }, trashedWith: null })
        .select('_id fileName fileSize folderId trashedAt')
        .lean(),
      this.folderModel
        .find({ ownerId, trashedAt: { $ne: null }, $expr: { $eq: ['$trashedWith', '$_id'] } })
        .lean<(FolderLike & { trashedAt: Date })[]>(),
    ]);

    const contents = folders.length
      ? await this.pdfFileModel.aggregate<{ _id: Types.ObjectId; count: number; size: number }>([
          { $match: { ownerId, trashedWith: { $in: folders.map((folder) => folder._id) } } },
          { $group: { _id: '$trashedWith', count: { $sum: 1 }, size: { $sum: '$fileSize' } } },
        ])
      : [];
    const contentsById = new Map(contents.map((row) => [row._id.toString(), row]));

    // "Was in": the folder path as it is now, trashed folders included.
    const parentIds = [
      ...files.flatMap((file) => (file.folderId ? [file.folderId] : [])),
      ...folders.flatMap((folder) => (folder.parentId ? [folder.parentId] : [])),
    ];
    const parents = parentIds.length
      ? await this.folderModel
          .find({ _id: { $in: parentIds } })
          .select('_id ancestors')
          .lean()
      : [];
    const paths = new Map(
      await Promise.all(
        parents.map(
          async (parent) =>
            [parent._id.toString(), await this.foldersService.names([...parent.ancestors, parent._id])] as const,
        ),
      ),
    );

    const items: TrashItem[] = [
      ...files.map((file) => ({
        kind: 'file' as const,
        id: file._id.toString(),
        name: file.fileName ?? '',
        ...this.dates(file.trashedAt as Date),
        size: Number(file.fileSize) || 0,
        fileCount: 0,
        location: (file.folderId && paths.get(file.folderId.toString())) || [],
      })),
      ...folders.map((folder) => {
        const inside = contentsById.get(folder._id.toString());
        return {
          kind: 'folder' as const,
          id: folder._id.toString(),
          name: folder.name,
          ...this.dates(folder.trashedAt),
          size: inside?.size ?? 0,
          fileCount: inside?.count ?? 0,
          location: (folder.parentId && paths.get(folder.parentId.toString())) || [],
        };
      }),
    ];
    return items.sort((a, b) => b.trashedAt.localeCompare(a.trashedAt));
  }

  /**
   * Brings items back. A file whose folder is gone or in Trash comes back to the root; a folder whose parent is gone
   * comes back to the root too, renamed "Name (2)" if the name is taken there.
   */
  async restore(userId: string, dto: TrashItemsDto): Promise<{ restored: RestoredItem[] }> {
    const ownerId = new Types.ObjectId(userId);
    const restored: RestoredItem[] = [];

    const files = await this.pdfFileModel.find({
      _id: { $in: dto.fileIds ?? [] },
      ownerId,
      trashedAt: { $ne: null },
      trashedWith: null,
    });
    for (const file of files) {
      const folderAlive = file.folderId ? await this.folderModel.exists({ _id: file.folderId, trashedAt: null }) : null;
      const toRoot = !!file.folderId && !folderAlive;
      await this.pdfFileModel.updateOne(
        { _id: file._id },
        { $set: { trashedAt: null, trashedWith: null, ...(toRoot ? { folderId: null } : {}) } },
      );
      restored.push({
        kind: 'file',
        id: file._id.toString(),
        name: file.fileName,
        folderId: toRoot ? null : (file.folderId?.toString() ?? null),
        toRoot,
      });
    }
    this.searchQueue.publish(
      'file.upsert',
      files.map((file) => file._id),
    );

    const folders = await this.folderModel
      .find({
        _id: { $in: dto.folderIds ?? [] },
        ownerId,
        trashedAt: { $ne: null },
        $expr: { $eq: ['$trashedWith', '$_id'] },
      })
      .lean<FolderLike[]>();
    for (const folder of folders) restored.push(await this.restoreFolder(folder));

    return { restored };
  }

  private async restoreFolder(folder: FolderLike): Promise<RestoredItem> {
    const parentAlive = folder.parentId
      ? await this.folderModel.exists({ _id: folder.parentId, trashedAt: null })
      : null;
    const toRoot = !!folder.parentId && !parentAlive;
    const parentId = toRoot ? null : folder.parentId;

    if (toRoot) {
      const below = await this.folderModel.find({ ancestors: folder._id }).lean<FolderLike[]>();
      const plan = planFolderMove(folder, below, null);
      await this.folderModel.bulkWrite([
        { updateOne: { filter: { _id: folder._id }, update: { $set: { parentId: null, ancestors: [] } } } },
        ...plan.descendants.map((child) => ({
          updateOne: { filter: { _id: child._id }, update: { $set: { ancestors: child.ancestors } } },
        })),
      ]);
    }

    const siblings = await this.folderModel
      .find({ ownerId: folder.ownerId, parentId, trashedAt: null })
      .select('nameKey')
      .lean();
    const name = nextFreeName(folder.name, new Set(siblings.map((sibling) => sibling.nameKey)));

    await this.folderModel.updateOne({ _id: folder._id }, { $set: { name, nameKey: folderNameKey(name) } });
    await this.folderModel.updateMany(
      { trashedWith: folder._id, trashedAt: { $ne: null } },
      { $set: { trashedAt: null, trashedWith: null } },
    );
    const files = await this.pdfFileModel.find({ trashedWith: folder._id }).select('_id').lean();
    await this.pdfFileModel.updateMany({ trashedWith: folder._id }, { $set: { trashedAt: null, trashedWith: null } });
    this.searchQueue.publish(
      'file.upsert',
      files.map((file) => file._id),
    );

    return { kind: 'folder', id: folder._id.toString(), name, folderId: parentId?.toString() ?? null, toRoot };
  }

  /** Deletes items in Trash forever: the files through `deleteFile` (S3, annotations, Recent, stars, storage). */
  async deleteForever(userId: string, dto: TrashItemsDto) {
    const ownerId = new Types.ObjectId(userId);
    const folderIds = (dto.folderIds ?? []).map((id) => new Types.ObjectId(id));
    const folders = await this.folderModel
      .find({ _id: { $in: folderIds }, ownerId, trashedAt: { $ne: null }, $expr: { $eq: ['$trashedWith', '$_id'] } })
      .select('_id')
      .lean();
    const trashedWith = folders.map((folder) => folder._id);

    const files = await this.pdfFileModel.find({
      ownerId,
      trashedAt: { $ne: null },
      $or: [{ _id: { $in: dto.fileIds ?? [] } }, { trashedWith: { $in: trashedWith } }],
    });
    for (const file of files) await this.pdfFilesService.deleteFile(file);
    if (trashedWith.length) await this.folderModel.deleteMany({ trashedWith: { $in: trashedWith } });

    return { deletedFiles: files.length, deletedFolders: folders.length };
  }

  async empty(userId: string) {
    const ownerId = new Types.ObjectId(userId);
    const files = await this.pdfFileModel.find({ ownerId, trashedAt: { $ne: null } });
    for (const file of files) await this.pdfFilesService.deleteFile(file);
    const { deletedCount } = await this.folderModel.deleteMany({ ownerId, trashedAt: { $ne: null } });
    return { deletedFiles: files.length, deletedFolders: deletedCount };
  }

  /** Deletes forever everything trashed more than `TRASH_RETENTION_DAYS` ago, `PURGE_BATCH_SIZE` files at a time. */
  @Cron(PURGE_CRON)
  async purge() {
    const cutoff = new Date(Date.now() - TRASH_RETENTION_DAYS * DAY_MS);
    let deleted = 0;
    for (;;) {
      const batch = await this.pdfFileModel.find({ trashedAt: { $ne: null, $lt: cutoff } }).limit(PURGE_BATCH_SIZE);
      if (batch.length === 0) break;
      for (const file of batch) {
        try {
          await this.pdfFilesService.deleteFile(file);
          deleted++;
        } catch (error) {
          // Leave it for tomorrow rather than loop on it today.
          this.logger.error(`Purge failed for ${file._id.toString()}: ${String(error)}`);
          return;
        }
      }
    }
    const { deletedCount } = await this.folderModel.deleteMany({ trashedAt: { $ne: null, $lt: cutoff } });
    if (deleted || deletedCount) this.logger.log(`Purged ${deleted} files and ${deletedCount} folders from Trash`);
  }

  private dates(trashedAt: Date) {
    return {
      trashedAt: trashedAt.toISOString(),
      purgeAt: new Date(trashedAt.getTime() + TRASH_RETENTION_DAYS * DAY_MS).toISOString(),
    };
  }
}
