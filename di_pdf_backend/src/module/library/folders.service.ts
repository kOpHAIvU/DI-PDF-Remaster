import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { AnyBulkWriteOperation, Model, Types } from 'mongoose';

import { PdfCollabGateway } from '@/common/gateway/gateway.module';

import { DocumentItemsService } from './document-items.service';
import { CreateFolderDto } from './dto/create-folder.dto';
import { MoveItemsDto } from './dto/move-items.dto';
import { UpdateFolderDto } from './dto/update-folder.dto';
import { folderDepth, folderNameKey, normalizeFolderName, planFolderMove } from './folder-rules';
import {
  DUPLICATE_KEY_CODE,
  FOLDER_LIMIT,
  FOLDER_NAME_TAKEN,
  FOLDER_NOT_FOUND,
  FOLDER_TOO_DEEP,
  MAX_FOLDER_DEPTH,
  MAX_FOLDERS_PER_USER,
  ROOT_FOLDER_ID,
} from './library.constants';
import { FolderContents, FolderLike, FolderNode, FolderRef, ListQuery, MoveResult } from './library.types';
import { Folder } from './schemas/folder.schema';
import { FILE_NOT_FOUND, NO_PERMISSION } from '../pdf-files/pdf-files.constants';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { SearchIndexQueue } from '../search/search-queue.service';

/** Folders of "My documents" (docs/find-and-organize-documents.md, section 2). Every method checks the caller owns them. */
@Injectable()
export class FoldersService {
  constructor(
    @InjectModel(Folder.name) private readonly folderModel: Model<Folder>,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    private readonly items: DocumentItemsService,
    private readonly gateway: PdfCollabGateway,
    private readonly searchQueue: SearchIndexQueue,
  ) {}

  /** A folder the caller owns and that isn't in Trash, or `404 FOLDER_NOT_FOUND`. */
  async findOwned(folderId: string, userId: string): Promise<FolderLike> {
    if (!Types.ObjectId.isValid(folderId)) throw new NotFoundException(FOLDER_NOT_FOUND);
    const folder = await this.folderModel
      .findOne({ _id: folderId, ownerId: new Types.ObjectId(userId), trashedAt: null })
      .lean<FolderLike>();
    if (!folder) throw new NotFoundException(FOLDER_NOT_FOUND);
    return folder;
  }

  /** The target of an upload or a move: `null` for the root, otherwise a folder the caller owns. */
  async resolveTarget(folderId: string | null | undefined, userId: string) {
    return folderId ? this.findOwned(folderId, userId) : null;
  }

  async create(userId: string, dto: CreateFolderDto): Promise<FolderNode> {
    const name = normalizeFolderName(dto.name);
    const parent = await this.resolveTarget(dto.parentId, userId);
    if (parent && folderDepth(parent) + 1 > MAX_FOLDER_DEPTH) throw new BadRequestException(FOLDER_TOO_DEEP);

    const ownerId = new Types.ObjectId(userId);
    if ((await this.folderModel.countDocuments({ ownerId })) >= MAX_FOLDERS_PER_USER) {
      throw new BadRequestException(FOLDER_LIMIT);
    }
    await this.assertNameFree(ownerId, parent?._id ?? null, name);

    try {
      const folder = await this.folderModel.create({
        name,
        nameKey: folderNameKey(name),
        ownerId,
        parentId: parent?._id ?? null,
        ancestors: parent ? [...parent.ancestors, parent._id] : [],
      });
      return {
        id: folder._id.toString(),
        name,
        parentId: parent?._id.toString() ?? null,
        fileCount: 0,
        color: 'default',
      };
    } catch (error) {
      throw this.nameClash(error);
    }
  }

  /** Every folder the caller has (not in Trash), with how many files each holds, for the sidebar and the Move dialog. */
  async tree(userId: string): Promise<FolderNode[]> {
    const ownerId = new Types.ObjectId(userId);
    const [folders, counts] = await Promise.all([
      this.folderModel.find({ ownerId, trashedAt: null }).sort({ nameKey: 1 }).lean<FolderLike[]>(),
      this.fileCounts(ownerId),
    ]);
    return folders.map((folder) => this.toNode(folder, counts));
  }

  /** A folder's sub-folders and one page of its files. `ROOT_FOLDER_ID` is the top of "My documents". */
  async contents(folderId: string, userId: string, query: ListQuery): Promise<FolderContents> {
    const ownerId = new Types.ObjectId(userId);
    const folder = folderId === ROOT_FOLDER_ID ? null : await this.findOwned(folderId, userId);
    const parentId = folder?._id ?? null;

    const [children, counts, list, breadcrumbs] = await Promise.all([
      this.folderModel.find({ ownerId, parentId, trashedAt: null }).sort({ nameKey: 1 }).lean<FolderLike[]>(),
      this.fileCounts(ownerId),
      this.items.listFiles({ ownerId, folderId: parentId }, query, userId),
      folder ? this.names(folder.ancestors) : Promise.resolve([]),
    ]);

    return {
      ...list,
      folder: folder
        ? {
            id: folder._id.toString(),
            name: folder.name,
            parentId: folder.parentId?.toString() ?? null,
            depth: folderDepth(folder),
          }
        : null,
      breadcrumbs,
      folders: children.map((child) => this.toNode(child, counts)),
    };
  }

  /** Rename, recolour and/or move. Moving rewrites `ancestors` of the folder and everything inside in one `bulkWrite`. */
  async update(folderId: string, userId: string, dto: UpdateFolderDto): Promise<FolderNode> {
    const folder = await this.findOwned(folderId, userId);
    const name = dto.name !== undefined ? normalizeFolderName(dto.name) : folder.name;
    const moving = dto.parentId !== undefined && (dto.parentId ?? null) !== (folder.parentId?.toString() ?? null);
    const target = moving ? await this.resolveTarget(dto.parentId, userId) : null;
    const parentId = moving ? (target?._id ?? null) : folder.parentId;

    if (moving || folderNameKey(name) !== folderNameKey(folder.name)) {
      await this.assertNameFree(folder.ownerId, parentId, name, folder._id);
    }

    try {
      if (moving) await this.moveFolder(folder, target);
      await this.folderModel.updateOne(
        { _id: folder._id },
        { $set: { name, nameKey: folderNameKey(name), ...(dto.color && { color: dto.color }) } },
      );
    } catch (error) {
      throw this.nameClash(error);
    }

    if (moving || name !== folder.name) this.searchQueue.publish('file.upsert', await this.fileIdsUnder(folder._id));
    const counts = await this.fileCounts(folder.ownerId);
    return this.toNode({ ...folder, name, parentId, color: dto.color ?? folder.color }, counts);
  }

  /**
   * `PATCH /pdf-files/move`: every file and folder must be the caller's and not in Trash, and every folder move must
   * be valid, before anything changes.
   */
  async moveItems(userId: string, dto: MoveItemsDto): Promise<MoveResult> {
    const ownerId = new Types.ObjectId(userId);
    const target = await this.resolveTarget(dto.targetFolderId, userId);
    const targetId = target?._id ?? null;
    const fileIds = [...new Set(dto.fileIds ?? [])];
    const folderIds = [...new Set(dto.folderIds ?? [])];

    const files = await this.pdfFileModel
      .find({ _id: { $in: fileIds }, trashedAt: null })
      .select('_id ownerId')
      .lean();
    if (files.length !== fileIds.length) throw new NotFoundException(FILE_NOT_FOUND);
    if (files.some((file) => file.ownerId?.toString() !== userId)) throw new BadRequestException(NO_PERMISSION);

    const folders = await Promise.all(folderIds.map((id) => this.findOwned(id, userId)));
    // Check every folder (cycle, depth, name) before moving any.
    for (const folder of folders) {
      const descendants = await this.descendants(folder._id);
      planFolderMove(folder, descendants, target);
      if (folder.parentId?.toString() !== targetId?.toString()) {
        await this.assertNameFree(ownerId, targetId, folder.name, folder._id);
      }
    }

    if (fileIds.length > 0) {
      await this.pdfFileModel.updateMany({ _id: { $in: fileIds }, ownerId }, { $set: { folderId: targetId } });
    }
    const reindex = [...fileIds];
    for (const folder of folders) {
      try {
        await this.moveFolder(folder, target);
      } catch (error) {
        throw this.nameClash(error);
      }
      reindex.push(...(await this.fileIdsUnder(folder._id)));
    }
    this.searchQueue.publish('file.upsert', reindex);

    return {
      movedFileIds: fileIds,
      movedFolderIds: folderIds,
      target: target ? { id: target._id.toString(), name: target.name } : null,
    };
  }

  /**
   * Moves the folder and everything in it to Trash. Each item gets `trashedWith = folderId`, so restoring the folder
   * brings back exactly what went with it. Files already in Trash keep their own entry.
   */
  async trash(folderId: string, userId: string) {
    const folder = await this.findOwned(folderId, userId);
    const now = new Date();
    const subtree = [folder._id, ...(await this.descendants(folder._id)).map((child) => child._id)];

    const files = await this.pdfFileModel
      .find({ ownerId: folder.ownerId, folderId: { $in: subtree }, trashedAt: null })
      .select('_id')
      .lean();
    await this.folderModel.updateMany(
      { _id: { $in: subtree }, trashedAt: null },
      { $set: { trashedAt: now, trashedWith: folder._id } },
    );
    await this.pdfFileModel.updateMany(
      { _id: { $in: files.map((file) => file._id) } },
      { $set: { trashedAt: now, trashedWith: folder._id } },
    );

    const fileIds = files.map((file) => file._id.toString());
    fileIds.forEach((id) => this.gateway.emitFileTrashed(id));
    this.searchQueue.publish('file.upsert', fileIds);
    return { _id: folder._id.toString(), name: folder.name, fileCount: fileIds.length };
  }

  /** Root → … names of these folder ids, in order. Missing folders are skipped. */
  async names(ids: Types.ObjectId[]): Promise<FolderRef[]> {
    if (ids.length === 0) return [];
    const folders = await this.folderModel
      .find({ _id: { $in: ids } })
      .select('_id name')
      .lean();
    const byId = new Map(folders.map((folder) => [folder._id.toString(), folder.name]));
    return ids.flatMap((id) => {
      const name = byId.get(id.toString());
      return name === undefined ? [] : [{ id: id.toString(), name }];
    });
  }

  /** Every live folder below this one. */
  descendants(folderId: Types.ObjectId) {
    return this.folderModel.find({ ancestors: folderId, trashedAt: null }).lean<FolderLike[]>();
  }

  private async moveFolder(folder: FolderLike, target: FolderLike | null) {
    const plan = planFolderMove(folder, await this.descendants(folder._id), target);
    const ops: AnyBulkWriteOperation<Folder>[] = [
      {
        updateOne: {
          filter: { _id: folder._id },
          update: { $set: { parentId: plan.parentId, ancestors: plan.ancestors } },
        },
      },
      ...plan.descendants.map((child) => ({
        updateOne: { filter: { _id: child._id }, update: { $set: { ancestors: child.ancestors } } },
      })),
    ];
    await this.folderModel.bulkWrite(ops);
  }

  /** Live files in this folder or any folder below it. */
  private async fileIdsUnder(folderId: Types.ObjectId) {
    const subtree = [folderId, ...(await this.descendants(folderId)).map((child) => child._id)];
    const files = await this.pdfFileModel
      .find({ folderId: { $in: subtree }, trashedAt: null })
      .select('_id')
      .lean();
    return files.map((file) => file._id.toString());
  }

  private async assertNameFree(
    ownerId: Types.ObjectId,
    parentId: Types.ObjectId | null,
    name: string,
    except?: Types.ObjectId,
  ) {
    const clash = await this.folderModel.exists({
      ownerId,
      parentId,
      nameKey: folderNameKey(name),
      trashedAt: null,
      ...(except ? { _id: { $ne: except } } : {}),
    });
    if (clash) throw new ConflictException(FOLDER_NAME_TAKEN);
  }

  /** A duplicate key from the unique sibling-name index (two creates at once) is the same 409. */
  private nameClash(error: unknown) {
    return (error as { code?: number })?.code === DUPLICATE_KEY_CODE ? new ConflictException(FOLDER_NAME_TAKEN) : error;
  }

  /** Live files per folder of this owner. */
  private async fileCounts(ownerId: Types.ObjectId) {
    const rows = await this.pdfFileModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { ownerId, trashedAt: null, folderId: { $ne: null } } },
      { $group: { _id: '$folderId', count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [row._id.toString(), row.count]));
  }

  private toNode(
    folder: Pick<FolderLike, '_id' | 'name' | 'parentId' | 'color'>,
    counts: Map<string, number>,
  ): FolderNode {
    return {
      id: folder._id.toString(),
      name: folder.name,
      parentId: folder.parentId?.toString() ?? null,
      fileCount: counts.get(folder._id.toString()) ?? 0,
      // Folders made before colours existed have none stored.
      color: folder.color ?? 'default',
    };
  }
}
