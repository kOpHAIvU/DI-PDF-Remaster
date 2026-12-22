import { BadRequestException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import Redis from 'ioredis';
import { Model, Types } from 'mongoose';
import { PDFDocument } from 'pdf-lib';
import { v4 as uuidv4 } from 'uuid';

import { AwsService } from '@/aws/aws.service';
import { PdfCollabGateway } from '@/common/gateway/gateway.module';

import { AddUserPermissionDto } from './dto/add-user-permission.dto';
import { CreatePdfFileDto } from './dto/create-pdf-file.dto';
import { MergePlanDto } from './dto/merge-pdf.dto';
import {
  GRANTABLE_ACCESS,
  GrantableAccess,
  isFileOwner,
  isGrantable,
  OWNER_ACCESS,
  resolveFileAccess,
  sameId,
} from './file-access';
import { FileContext, PdfFileDocument } from './file-access.types';
import { filePeople } from './file-people';
import {
  DAMAGED_PDF,
  FILE_NOT_FOUND,
  INVALID_MERGE_PLAN,
  INVALID_PAGE_RANGE,
  INVALID_THUMBNAIL,
  MAKE_PUBLIC_FIRST,
  MERGE_MAX_PAGES,
  NO_PERMISSION,
  NO_FILE_UPLOADED,
  ONLY_PDF_ALLOWED,
  OUT_OF_STORAGE,
  PASSWORD_PROTECTED_PDF,
  PDF_MIME_TYPE,
  PRESIGNED_URL_CACHE_SECONDS,
  PRESIGNED_URL_TTL_SECONDS,
  STORAGE_LIMIT_BYTES,
  THUMBNAIL_PREFIX,
  TOO_MANY_PAGES,
  UNPROCESSABLE_STATUS,
  USER_NOT_FOUND,
} from './pdf-files.constants';
import { bodyToBuffer, parsePageRange, partError } from './pdf-merge';
import { isPdfBuffer, thumbnailExtension } from './pdf-upload';
import { AccessLevel, FileType, PdfFile } from './schemas/pdf-file.schema';
import { toStored } from '../annotations/annotations.mapper';
import { Annotation } from '../annotations/schemas/annotation.schema';
import { DocumentItemsService } from '../library/document-items.service';
import { MoveItemsDto } from '../library/dto/move-items.dto';
import { FoldersService } from '../library/folders.service';
import { sharedWithMeMatch } from '../library/library-queries';
import { ListQuery } from '../library/library.types';
import { StarsService } from '../library/stars.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotifyInput } from '../notifications/notifications.types';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { OcrJobs } from '../ocr/ocr-jobs.service';
import { openedNow } from '../recent-document/recent-document.dates';
import { RecentDocument } from '../recent-document/schemas/recent-document.schema';
import { SearchIndexQueue } from '../search/search-queue.service';
import { User } from '../user/schemas/user.schema';

@Injectable()
export class PdfFilesService {
  private readonly logger = new Logger(PdfFilesService.name);

  constructor(
    @InjectModel(PdfFile.name)
    private pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    @InjectModel(Annotation.name)
    private readonly annotationModel: Model<Annotation>,
    @InjectModel(RecentDocument.name)
    private readonly recentDocumentModel: Model<RecentDocument>,
    @Inject('REDIS_CLIENT') private readonly redisClient: Redis,
    private readonly awsService: AwsService,
    private readonly gateway: PdfCollabGateway,
    private readonly folders: FoldersService,
    private readonly stars: StarsService,
    private readonly items: DocumentItemsService,
    private readonly searchQueue: SearchIndexQueue,
    private readonly notifications: NotificationsService,
    private readonly ocrJobs: OcrJobs,
  ) {}

  /**
   * Stores an uploaded PDF. The size is measured here, never taken from the client, and the storage quota is
   * reserved in one atomic update so parallel uploads can't overshoot it. If anything after the reservation
   * fails, the quota is given back and whatever was already created is removed.
   */
  async uploadPdf(
    file: Express.Multer.File | undefined,
    userId: Types.ObjectId | string,
    dto: CreatePdfFileDto,
    thumbnail?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException(NO_FILE_UPLOADED);
    if (!isPdfBuffer(file.buffer)) throw new BadRequestException(ONLY_PDF_ALLOWED);
    // Uploading from inside a folder puts the file there; the folder must be the uploader's and not in Trash.
    const folder = await this.folders.resolveTarget(dto.folderId, userId.toString());
    return await this.storePdf(file.buffer, file.originalname, userId, {
      fileName: dto.fileName,
      type: dto.type ?? FileType.DEFAULT,
      folderId: folder?._id ?? null,
      thumbnail,
      size: file.size,
    });
  }

  /**
   * Combines PDFs into one new private file the caller owns (docs/design/merge-pdf-spec.md). Inputs are files the
   * caller can open (any role) or files sent with the request, in plan order, each with an optional page range. The
   * originals are never changed, annotations are not copied, and the result is stored and counted like an upload.
   * An error about one input carries its `part` index.
   */
  async mergePdfs(userId: Types.ObjectId | string, rawPlan: string | undefined, uploads: Express.Multer.File[] = []) {
    const plan = await this.parseMergePlan(rawPlan);
    const merged = await PDFDocument.create();
    let total = 0;

    for (const [index, part] of plan.parts.entries()) {
      const bytes = await this.mergeInput(userId, part, index, uploads);
      let source: PDFDocument;
      let pageCount: number;
      try {
        // Loaded even when encrypted so it can be told apart from a damaged file (pdf-lib can't copy its pages).
        // pdf-lib reads leniently: a file with no readable page is damaged too.
        source = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
        pageCount = source.getPageCount();
      } catch {
        throw partError(UNPROCESSABLE_STATUS, DAMAGED_PDF, index);
      }
      if (source.isEncrypted) throw partError(UNPROCESSABLE_STATUS, PASSWORD_PROTECTED_PDF, index);
      if (pageCount === 0) throw partError(UNPROCESSABLE_STATUS, DAMAGED_PDF, index);
      let pages: number[];
      try {
        pages = parsePageRange(part.pages, pageCount);
      } catch {
        throw partError(HttpStatus.BAD_REQUEST, INVALID_PAGE_RANGE, index, { pageCount });
      }
      total += pages.length;
      if (total > MERGE_MAX_PAGES) throw partError(HttpStatus.BAD_REQUEST, TOO_MANY_PAGES, index);
      const copied = await merged.copyPages(source, pages);
      copied.forEach((page) => merged.addPage(page));
    }

    const buffer = Buffer.from(await merged.save());
    const fileName = plan.name.toLowerCase().endsWith('.pdf') ? plan.name : `${plan.name}.pdf`;
    // Merged files land in "My documents"; the viewer uploads the preview afterwards (`setThumbnail`).
    return await this.storePdf(buffer, fileName, userId, { fileName, type: FileType.DEFAULT, folderId: null });
  }

  private async parseMergePlan(rawPlan: string | undefined) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawPlan ?? '');
    } catch {
      throw new BadRequestException(INVALID_MERGE_PLAN);
    }
    const plan = plainToInstance(MergePlanDto, parsed);
    if (!plan || (await validate(plan, { whitelist: true, forbidNonWhitelisted: true })).length > 0) {
      throw new BadRequestException(INVALID_MERGE_PLAN);
    }
    return plan;
  }

  /** One input's bytes: a stored file the caller can open, or an uploaded PDF. */
  private async mergeInput(
    userId: Types.ObjectId | string,
    part: MergePlanDto['parts'][number],
    index: number,
    uploads: Express.Multer.File[],
  ): Promise<Buffer> {
    if (part.source === 'upload') {
      const upload = part.index === undefined ? undefined : uploads[part.index];
      if (!upload) throw partError(HttpStatus.BAD_REQUEST, NO_FILE_UPLOADED, index);
      if (!isPdfBuffer(upload.buffer)) throw partError(HttpStatus.BAD_REQUEST, ONLY_PDF_ALLOWED, index);
      return upload.buffer;
    }
    const file = await this.pdfFileModel.findById(part.fileId);
    if (!file || file.trashedAt) throw partError(HttpStatus.NOT_FOUND, FILE_NOT_FOUND, index);
    if (!resolveFileAccess(file, userId, part.shared ?? null).access) {
      throw partError(HttpStatus.FORBIDDEN, NO_PERMISSION, index);
    }
    return await bodyToBuffer(await this.awsService.getFile(file.storagePath));
  }

  /**
   * Stores a new PDF the caller owns. The size is measured here, never taken from the client, and the storage quota is
   * reserved in one atomic update so parallel uploads can't overshoot it. If anything after the reservation fails,
   * the quota is given back and whatever was already created is removed.
   */
  private async storePdf(
    buffer: Buffer,
    originalName: string,
    userId: Types.ObjectId | string,
    meta: {
      fileName: string;
      type: FileType;
      folderId: Types.ObjectId | null;
      thumbnail?: Express.Multer.File;
      /** Multer's count for an upload; a merge's result is measured from its bytes. */
      size?: number;
    },
  ) {
    const size = meta.size ?? buffer.length;
    const reserved = await this.userModel.findOneAndUpdate(
      // `usedStorage: null` also matches accounts created without the field.
      { _id: userId, $or: [{ usedStorage: null }, { usedStorage: { $lte: STORAGE_LIMIT_BYTES - size } }] },
      { $inc: { usedStorage: size } },
    );
    if (!reserved) {
      if (!(await this.userModel.exists({ _id: userId }))) throw new BadRequestException(USER_NOT_FOUND);
      throw new BadRequestException(OUT_OF_STORAGE);
    }

    const storagePath = `pdfs/${uuidv4()}-${originalName}`;
    let pdfId: Types.ObjectId | undefined;
    let thumbnailPath: string | null = null;
    try {
      await this.awsService.uploadFile(storagePath, buffer, PDF_MIME_TYPE);

      const newPdfFile = await this.pdfFileModel.create({
        fileName: meta.fileName,
        fileSize: size,
        storagePath,
        ownerId: userId,
        type: meta.type,
        folderId: meta.folderId,
      });
      pdfId = newPdfFile._id;

      const newRecent = await this.recentDocumentModel.create({
        fileId: newPdfFile._id.toString(),
        userId: userId,
        ...openedNow(),
      });

      // The preview is optional: a missing or refused one never fails the upload.
      thumbnailPath = await this.storeThumbnail(newPdfFile._id, meta.thumbnail);
      if (thumbnailPath) {
        await this.pdfFileModel.updateOne({ _id: newPdfFile._id }, { $set: { thumbnailPath } });
        newPdfFile.thumbnailPath = thumbnailPath;
      }

      this.searchQueue.publish('file.content', [newPdfFile._id]);
      this.ocrJobs.request(newPdfFile._id, storagePath);
      return { newRecent, newPdfFile };
    } catch (error) {
      await this.rollbackUpload(userId, size, storagePath, pdfId, thumbnailPath);
      throw error;
    }
  }

  /**
   * Stores a first-page preview at `thumbnails/<fileId>.<ext>` and returns its key, or `null` when there is none, it
   * is refused (`thumbnailExtension`) or S3 fails. Previews don't count towards `usedStorage`.
   */
  private async storeThumbnail(fileId: Types.ObjectId, thumbnail: Express.Multer.File | undefined) {
    if (!thumbnail) return null;
    const extension = thumbnailExtension(thumbnail);
    if (!extension) {
      this.logger.warn(`Ignored an invalid preview for ${fileId.toString()}`);
      return null;
    }
    const key = `${THUMBNAIL_PREFIX}${fileId.toString()}.${extension}`;
    try {
      await this.awsService.uploadFile(key, thumbnail.buffer, thumbnail.mimetype);
      return key;
    } catch (error) {
      this.logger.error(`Could not store the preview of ${fileId.toString()}: ${String(error)}`);
      return null;
    }
  }

  /**
   * Owner or Edit (checked by `FileAccessGuard`). Backfills the preview of a file that has none, rendered by the
   * viewer. A file that already has one keeps it, so the first preview sent wins.
   */
  async setThumbnail(file: PdfFileDocument, thumbnail: Express.Multer.File | undefined) {
    if (file.thumbnailPath) return { thumbnail: false };
    if (!thumbnailExtension(thumbnail)) throw new BadRequestException(INVALID_THUMBNAIL);

    const key = await this.storeThumbnail(file._id, thumbnail);
    if (!key) throw new BadRequestException(INVALID_THUMBNAIL);

    // Only set it if nobody else did in the meantime.
    const { modifiedCount } = await this.pdfFileModel.updateOne(
      { _id: file._id, $or: [{ thumbnailPath: null }, { thumbnailPath: { $exists: false } }] },
      { $set: { thumbnailPath: key } },
    );
    return { thumbnail: modifiedCount > 0 };
  }

  /** Undoes a failed upload. Each step is best effort, so one failure doesn't stop the others. */
  private async rollbackUpload(
    userId: Types.ObjectId | string,
    size: number,
    storagePath: string,
    pdfId: Types.ObjectId | undefined,
    thumbnailPath: string | null = null,
  ) {
    const steps: Promise<unknown>[] = [
      this.userModel.updateOne({ _id: userId }, { $inc: { usedStorage: -size } }),
      this.awsService.deleteFile(storagePath),
    ];
    if (thumbnailPath) steps.push(this.awsService.deleteFile(thumbnailPath));
    if (pdfId) {
      steps.push(
        this.pdfFileModel.deleteOne({ _id: pdfId }),
        this.recentDocumentModel.deleteMany({ fileId: pdfId.toString() }),
        this.annotationModel.deleteMany({ pdfId: pdfId.toString() }),
      );
    }
    const results = await Promise.allSettled(steps);
    results
      .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
      .forEach((result) => this.logger.error(`Upload rollback step failed: ${String(result.reason)}`));
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async renameFile(file: PdfFileDocument, fileName: string) {
    file.fileName = fileName;
    await file.save();
    this.searchQueue.publish('file.upsert', [file._id]);
    return file;
  }

  /**
   * Owner only (checked by `FileAccessGuard`). `DELETE /pdf-files/:id` moves the file to Trash: nobody else can open it
   * any more, it leaves every list and search, and the people who have it open are told. Storage stays counted until
   * it is deleted forever (`deleteFile`, from Trash).
   */
  async trashFile(file: PdfFileDocument) {
    file.trashedAt = new Date();
    file.trashedWith = null;
    await file.save();
    await this.forgetDownloadUrl(file);
    this.gateway.emitFileTrashed(file._id.toString());
    this.searchQueue.publish('file.upsert', [file._id]);
    return { _id: file._id, fileName: file.fileName, trashedAt: file.trashedAt };
  }

  /** The "Shared with me" page: files other people shared with the caller, still public and not in Trash. */
  listShared(userId: string, query: ListQuery) {
    return this.items.listFiles(sharedWithMeMatch(userId), query, userId);
  }

  listStarred(userId: string, query: ListQuery) {
    return this.stars.list(userId, query);
  }

  star(file: PdfFileDocument, userId: string) {
    return this.stars.star(file, userId);
  }

  unstar(fileId: string, userId: string) {
    return this.stars.unstar(fileId, userId);
  }

  moveItems(userId: string, dto: MoveItemsDto) {
    return this.folders.moveItems(userId, dto);
  }

  /**
   * Deletes the file forever (from Trash, or the 30-day purge). Deletes the file for everyone: the document first, so nobody can open
   * it any more, then its annotations, recognised text, every Recent entry, the cached download URL, the S3 object and its preview,
   * and gives the owner's storage back. The clean-up steps are best effort and logged, so one failure doesn't leave the rest.
   */
  async deleteFile(file: PdfFileDocument) {
    await this.pdfFileModel.deleteOne({ _id: file._id });

    const size = Number(file.fileSize) || 0;
    const results = await Promise.allSettled([
      this.annotationModel.deleteMany({ pdfId: file._id.toString() }),
      this.recentDocumentModel.deleteMany({ fileId: file._id }),
      this.stars.removeForFile(file._id),
      this.ocrJobs.remove(file._id),
      this.forgetDownloadUrl(file),
      this.awsService.deleteFile(file.storagePath),
      ...(file.thumbnailPath ? [this.awsService.deleteFile(file.thumbnailPath)] : []),
      this.releaseStorage(file.ownerId, size),
    ]);
    results
      .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
      .forEach((result) => this.logger.error(`Delete clean-up step failed for ${file._id}: ${String(result.reason)}`));

    this.searchQueue.publish('file.delete', [file._id]);
    return { _id: file._id };
  }

  /** Gives storage back, never going below zero (older files may have recorded a wrong size). */
  private async releaseStorage(userId: Types.ObjectId | string, size: number) {
    if (size <= 0) return;
    // An update pipeline (array): Mongoose 9 runs one only when asked to.
    await this.userModel.updateOne(
      { _id: userId },
      [{ $set: { usedStorage: { $max: [0, { $subtract: [{ $ifNull: ['$usedStorage', 0] }, size] }] } } }],
      { updatePipeline: true },
    );
  }

  /**
   * Creates or bumps the caller's Recent entry in one atomic upsert. A find-then-create raced on the unique
   * (fileId, userId) index when the same file was opened twice at once and failed the request.
   */
  async updateRecent(fileId: Types.ObjectId | string, userId: Types.ObjectId | string) {
    await this.recentDocumentModel.updateOne(
      { fileId: new Types.ObjectId(fileId.toString()), userId: new Types.ObjectId(userId.toString()) },
      { $set: openedNow() },
      { upsert: true },
    );
  }

  /**
   * Forgets the shared presigned URL after access is revoked, so later requests get a fresh one.
   * A URL someone already holds stays valid until it expires (`PRESIGNED_URL_TTL_SECONDS`).
   */
  private async forgetDownloadUrl(file: PdfFileDocument) {
    await this.redisClient.del(file._id.toString());
  }

  private async removeRecent(fileId: Types.ObjectId | string, userIds: (Types.ObjectId | string)[]) {
    if (userIds.length === 0) return;
    await Promise.all([
      this.recentDocumentModel.deleteMany({
        fileId: fileId.toString(),
        userId: { $in: userIds.map((id) => id.toString()) },
      }),
      this.stars.removeForUsers(fileId, userIds),
    ]);
  }

  /** Access was already checked by `FileAccessGuard` (`FileRole.READ`); this loads what the viewer needs. */
  async getPdf(fileContext: FileContext, userId: Types.ObjectId | string | undefined) {
    const { file, access, storedAccess, link } = fileContext;

    // A signed-in user who opens a link keeps that access afterwards; a link never lowers a stored role.
    if (userId && link && access !== OWNER_ACCESS && access !== storedAccess && isGrantable(access)) {
      const userObjectId = new Types.ObjectId(userId.toString());
      const index = file.sharedWith.findIndex((entry) => sameId(entry.userId, userObjectId));
      if (index === -1) file.sharedWith.push({ userId: userObjectId, access });
      else file.sharedWith[index].access = access;
      file.markModified('sharedWith');
      await file.save();
      this.searchQueue.publish('file.upsert', [file._id]);
    }

    // Rows only: documents from before per-annotation storage have no `annotationId` and are skipped.
    const annotations = (
      await this.annotationModel
        .find({ pdfId: file._id.toString(), annotationId: { $exists: true }, deletedAt: null })
        .lean<Annotation[]>()
    ).map(toStored);

    const presignedUrl = await this.downloadUrl(file);

    if (userId) {
      await this.updateRecent(file._id, userId);
      // The owner hears about the first time each person opens a file they shared.
      await this.notifications.recordOpen(file, userId.toString());
    }

    const ownerInformation = await this.userModel.findById(file.ownerId);

    return {
      file,
      owner: {
        gmail: ownerInformation?.gmail,
        fullName: ownerInformation?.fullName,
        avatar: ownerInformation?.avatar,
      },
      annotations,
      access,
      url: presignedUrl,
    };
  }

  /**
   * Any signed-in access, without a share link (checked by `FileAccessGuard`). What the MCP server needs to read a
   * file: no annotations, no Recent entry and no "opened" notification for the owner, unlike `getPdf`.
   */
  async getContent({ file, access }: FileContext) {
    return {
      fileId: file._id.toString(),
      fileName: file.fileName,
      fileSize: file.fileSize,
      access,
      url: await this.downloadUrl(file),
    };
  }

  /** The file's presigned S3 URL, shared through Redis by everyone who opens it. */
  private async downloadUrl(file: PdfFileDocument): Promise<string> {
    const cacheKey = file._id.toString();
    let presignedUrl: string | null = await this.redisClient.get(cacheKey);
    if (!presignedUrl) {
      presignedUrl = await this.awsService.getPresignedUrl(file.storagePath, PRESIGNED_URL_TTL_SECONDS);
      if (!presignedUrl) throw new BadRequestException('File could not be loaded');
      // Cache for less than the URL lives, so a cached URL never hands out one that is about to expire.
      await this.redisClient.set(cacheKey, presignedUrl, 'EX', PRESIGNED_URL_CACHE_SECONDS);
    }
    return presignedUrl;
  }

  /** Any signed-in access (checked by `FileAccessGuard`): the owner and invited people, for @mentions. */
  people(file: PdfFileDocument) {
    return filePeople(file, this.userModel);
  }

  /**
   * Owner only (checked by `FileAccessGuard`). What the share dialog needs, for opening it outside the viewer
   * (the Dashboard). Unlike `getPdf`, it doesn't bump the Recent entry or sign a download URL.
   */
  getSharing(file: PdfFileDocument) {
    return {
      _id: file._id.toString(),
      fileName: file.fileName,
      ownerId: file.ownerId?.toString(),
      isPublic: file.isPublic,
      sharedWith: file.sharedWith.map(({ userId, access }) => ({ userId: userId.toString(), access })),
      sharedLink: file.sharedLink.map(({ access, token }) => ({ access, token })),
    };
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async setIsPublic(file: PdfFileDocument, isPublic: boolean) {
    file.isPublic = isPublic;
    let removedUsers: Types.ObjectId[] = [];

    if (file.isPublic) {
      // Reuse existing links so turning sharing on again doesn't pile up tokens.
      for (const access of GRANTABLE_ACCESS) {
        if (!file.sharedLink.some((link) => link.access === access)) {
          file.sharedLink.push({ access, token: this.newToken(file) });
        }
      }
      file.markModified('sharedLink');
    } else {
      // Private means owner only: every link and every invited user loses access.
      removedUsers = file.sharedWith.map((entry) => entry.userId);
      await this.removeRecent(
        file._id,
        file.sharedWith.map((entry) => entry.userId),
      );
      file.sharedLink = [];
      file.sharedWith = [];
      await this.forgetDownloadUrl(file);
      await this.stars.removeAllExcept(file._id, file.ownerId);
    }

    await file.save();
    this.searchQueue.publish('file.upsert', [file._id]);
    if (removedUsers.length) {
      await this.notifications.notify({
        type: NotificationType.FILE_ACCESS_REMOVED,
        actorId: file.ownerId,
        recipients: removedUsers,
        fileId: file._id,
      });
    }

    return file;
  }

  /** Owner only (checked by `FileAccessGuard`). `ownerId` is the caller: the actor of the notification and email. */
  async addUserPermission(
    file: PdfFileDocument,
    ownerId: Types.ObjectId | string,
    userPermission: AddUserPermissionDto,
  ) {
    const targetUserId = new Types.ObjectId(userPermission.userId.toString());

    if (isFileOwner(file, targetUserId)) throw new BadRequestException('The owner already has full access');

    const index = file.sharedWith.findIndex((entry) => sameId(entry.userId, targetUserId));
    const previousAccess = index === -1 ? undefined : file.sharedWith[index].access;
    let notification: Pick<NotifyInput, 'type' | 'payload'> | undefined;

    if (userPermission.access === AccessLevel.REMOVE) {
      if (index === -1) return file;
      file.sharedWith.splice(index, 1);
      await this.removeRecent(file._id, [targetUserId]);
      await this.forgetDownloadUrl(file);
      notification = { type: NotificationType.FILE_ACCESS_REMOVED, payload: { previousAccess } };
    } else if (index !== -1) {
      file.sharedWith[index].access = userPermission.access;
      if (previousAccess !== userPermission.access) {
        notification = {
          type: NotificationType.FILE_ACCESS_CHANGED,
          payload: { access: userPermission.access, previousAccess },
        };
      }
    } else {
      // Invited users can only open a public file, so don't let an invite silently do nothing.
      if (!file.isPublic) throw new BadRequestException(MAKE_PUBLIC_FIRST);

      const user = await this.userModel.findById(targetUserId);
      if (!user) throw new BadRequestException('User not found');

      file.sharedWith.push({ userId: targetUserId, access: userPermission.access });
      await this.updateRecent(file._id, targetUserId);
      notification = { type: NotificationType.FILE_SHARED, payload: { access: userPermission.access } };
    }

    file.markModified('sharedWith');
    await file.save();
    this.searchQueue.publish('file.upsert', [file._id]);
    // After the save, so the recipient's new access is what `notify` checks. Sends the share email too.
    if (notification) {
      await this.notifications.notify({
        ...notification,
        actorId: ownerId,
        recipients: [targetUserId],
        fileId: file._id,
      });
    }

    return file;
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async addLinkPermission(file: PdfFileDocument, access: GrantableAccess) {
    if (!file.isPublic) throw new BadRequestException(MAKE_PUBLIC_FIRST);

    const existedLink = file.sharedLink.find((link) => link.access === access);
    if (existedLink) return existedLink;

    const newData = { token: this.newToken(file), access };
    file.sharedLink.push(newData);
    file.markModified('sharedLink');
    await file.save();

    return newData;
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async removeUserPermission(file: PdfFileDocument, targetUserId: Types.ObjectId | string) {
    const index = file.sharedWith.findIndex((entry) => sameId(entry.userId, targetUserId));
    if (index === -1) throw new BadRequestException('User not found');

    const previousAccess = file.sharedWith[index].access;
    file.sharedWith.splice(index, 1);
    file.markModified('sharedWith');
    await file.save();
    await this.removeRecent(file._id, [targetUserId]);
    await this.forgetDownloadUrl(file);
    this.searchQueue.publish('file.upsert', [file._id]);
    await this.notifications.notify({
      type: NotificationType.FILE_ACCESS_REMOVED,
      actorId: file.ownerId,
      recipients: [targetUserId],
      fileId: file._id,
      payload: { previousAccess },
    });

    return { message: 'Permission removed successfully' };
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async removeLinkPermission(file: PdfFileDocument, token: string) {
    const index = file.sharedLink.findIndex((link) => link.token === token);
    if (index === -1) throw new BadRequestException('Link not found');

    // Users who already joined through this link keep their stored access in `sharedWith`.
    file.sharedLink.splice(index, 1);
    file.markModified('sharedLink');
    await file.save();

    return { message: 'Permission removed successfully' };
  }

  private newToken(file: { sharedLink: { token: string }[] }) {
    const existing = new Set(file.sharedLink.map((link) => link.token));
    let token: string;
    do {
      token = uuidv4();
    } while (existing.has(token));
    return token;
  }
}
