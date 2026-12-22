import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { PDFDocument, PDFName } from 'pdf-lib';

import { AwsService } from '@/aws/aws.service';
import { PdfCollabGateway } from '@/common/gateway/gateway.module';
import { mockProvider } from '@/common/testing/mock-providers';

import { CreatePdfFileDto } from './dto/create-pdf-file.dto';
import { FileContext } from './file-access.types';
import {
  DAMAGED_PDF,
  FILE_NOT_FOUND,
  INVALID_MERGE_PLAN,
  INVALID_PAGE_RANGE,
  INVALID_THUMBNAIL,
  MERGE_MAX_PAGES,
  NO_PERMISSION,
  PASSWORD_PROTECTED_PDF,
  TOO_MANY_PAGES,
  MAX_THUMBNAIL_SIZE_BYTES,
  NO_FILE_UPLOADED,
  ONLY_PDF_ALLOWED,
  OUT_OF_STORAGE,
  STORAGE_LIMIT_BYTES,
  USER_NOT_FOUND,
} from './pdf-files.constants';
import { PdfFilesService } from './pdf-files.service';
import { isPdfBuffer, PDF_UPLOAD_OPTIONS, thumbnailExtension } from './pdf-upload';
import { PdfFile } from './schemas/pdf-file.schema';
import { Annotation } from '../annotations/schemas/annotation.schema';
import { DocumentItemsService } from '../library/document-items.service';
import { FoldersService } from '../library/folders.service';
import { StarsService } from '../library/stars.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { OcrJobs } from '../ocr/ocr-jobs.service';
import { RecentDocument } from '../recent-document/schemas/recent-document.schema';
import { SearchIndexQueue } from '../search/search-queue.service';
import { User } from '../user/schemas/user.schema';

const userId = new Types.ObjectId().toString();
const pdfId = new Types.ObjectId();
const dto: CreatePdfFileDto = { fileName: 'report.pdf' };

const pdfFile = (bytes = '%PDF-1.7 body', size = 1024) =>
  ({
    buffer: Buffer.from(bytes, 'latin1'),
    size,
    originalname: 'report.pdf',
    mimetype: 'application/pdf',
  }) as Express.Multer.File;

const WEBP_BYTES = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]);
const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

/** A real PDF whose pages are `width` points wide, so a merge's page order can be checked by width. */
async function makePdf(widths: number[], encrypted = false) {
  const doc = await PDFDocument.create();
  widths.forEach((width) => doc.addPage([width, 200]));
  if (encrypted) doc.context.trailerInfo.Encrypt = doc.context.obj({ Filter: PDFName.of('Standard') });
  return Buffer.from(await doc.save());
}

const upload = (buffer: Buffer) =>
  ({ buffer, size: buffer.length, originalname: 'local.pdf', mimetype: 'application/pdf' }) as Express.Multer.File;

const image = (buffer: Buffer, mimetype: string, size = buffer.length) =>
  ({ buffer, size, mimetype, fieldname: 'thumbnail', originalname: 'thumb' }) as Express.Multer.File;

describe('PdfFilesService', () => {
  let service: PdfFilesService;
  let userModel: Record<string, jest.Mock>;
  let pdfFileModel: Record<string, jest.Mock>;
  let recentModel: Record<string, jest.Mock>;
  let annotationModel: Record<string, jest.Mock>;
  let aws: Record<string, jest.Mock>;
  let redis: Record<string, jest.Mock>;
  let gateway: Record<string, jest.Mock>;
  let stars: Record<string, jest.Mock>;
  let searchQueue: Record<string, jest.Mock>;
  let ocrJobs: Record<string, jest.Mock>;
  let notifications: { notify: jest.Mock; recordOpen?: jest.Mock };

  beforeEach(async () => {
    userModel = {
      findOneAndUpdate: jest.fn().mockResolvedValue({ _id: userId }),
      updateOne: jest.fn().mockResolvedValue({}),
      exists: jest.fn().mockResolvedValue({ _id: userId }),
    };
    pdfFileModel = {
      create: jest.fn().mockResolvedValue({ _id: pdfId }),
      deleteOne: jest.fn().mockResolvedValue({}),
      updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    };
    recentModel = { create: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) };
    annotationModel = { create: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) };
    redis = { del: jest.fn().mockResolvedValue(1) };
    gateway = { emitFileTrashed: jest.fn() };
    stars = {
      removeForFile: jest.fn().mockResolvedValue(undefined),
      removeForUsers: jest.fn().mockResolvedValue(undefined),
      removeAllExcept: jest.fn().mockResolvedValue(undefined),
    };
    searchQueue = { publish: jest.fn() };
    ocrJobs = { request: jest.fn(), remove: jest.fn().mockResolvedValue(undefined) };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    aws = { uploadFile: jest.fn().mockResolvedValue({}), deleteFile: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PdfFilesService,
        { provide: getModelToken(PdfFile.name), useValue: pdfFileModel },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: getModelToken(Annotation.name), useValue: annotationModel },
        { provide: getModelToken(RecentDocument.name), useValue: recentModel },
        { provide: 'REDIS_CLIENT', useValue: redis },
        { provide: NotificationsService, useValue: notifications },
        { provide: AwsService, useValue: aws },
        { provide: PdfCollabGateway, useValue: gateway },
        { provide: FoldersService, useValue: { resolveTarget: jest.fn().mockResolvedValue(null) } },
        { provide: StarsService, useValue: stars },
        mockProvider(DocumentItemsService),
        { provide: SearchIndexQueue, useValue: searchQueue },
        { provide: OcrJobs, useValue: ocrJobs },
      ],
    }).compile();

    service = module.get<PdfFilesService>(PdfFilesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('uploadPdf', () => {
    it('refuses a request without a file', async () => {
      await expect(service.uploadPdf(undefined, userId, dto)).rejects.toThrow(NO_FILE_UPLOADED);
      expect(userModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('refuses bytes that are not a PDF, whatever the MIME type says', async () => {
      await expect(service.uploadPdf(pdfFile('MZ not a pdf'), userId, dto)).rejects.toThrow(ONLY_PDF_ALLOWED);
      expect(aws.uploadFile).not.toHaveBeenCalled();
    });

    it('reserves the measured size atomically, ignoring any size the client sent', async () => {
      await service.uploadPdf(pdfFile(undefined, 2048), userId, { ...dto, fileSize: '1' });

      const [filter, update] = userModel.findOneAndUpdate.mock.calls[0];
      expect(filter.$or).toContainEqual({ usedStorage: { $lte: STORAGE_LIMIT_BYTES - 2048 } });
      expect(update).toEqual({ $inc: { usedStorage: 2048 } });
      expect(pdfFileModel.create).toHaveBeenCalledWith(expect.objectContaining({ fileSize: 2048 }));
    });

    it('answers Out of memory when the quota is full', async () => {
      userModel.findOneAndUpdate.mockResolvedValue(null);
      await expect(service.uploadPdf(pdfFile(), userId, dto)).rejects.toThrow(OUT_OF_STORAGE);
      expect(aws.uploadFile).not.toHaveBeenCalled();
    });

    it('answers User not found when the account is gone', async () => {
      userModel.findOneAndUpdate.mockResolvedValue(null);
      userModel.exists.mockResolvedValue(null);
      await expect(service.uploadPdf(pdfFile(), userId, dto)).rejects.toThrow(USER_NOT_FOUND);
    });

    it('starts the file with no annotation rows', async () => {
      await service.uploadPdf(pdfFile(), userId, dto);
      expect(annotationModel.create).not.toHaveBeenCalled();
    });

    it('gives the quota back and deletes the S3 object when S3 fails', async () => {
      aws.uploadFile.mockRejectedValue(new Error('S3 down'));

      await expect(service.uploadPdf(pdfFile(undefined, 500), userId, dto)).rejects.toThrow('S3 down');
      expect(userModel.updateOne).toHaveBeenCalledWith({ _id: userId }, { $inc: { usedStorage: -500 } });
      expect(aws.deleteFile).toHaveBeenCalled();
      expect(pdfFileModel.deleteOne).not.toHaveBeenCalled();
    });

    it('removes the created file document too when a later step fails', async () => {
      recentModel.create.mockRejectedValue(new Error('db down'));

      await expect(service.uploadPdf(pdfFile(), userId, dto)).rejects.toThrow('db down');
      expect(pdfFileModel.deleteOne).toHaveBeenCalledWith({ _id: pdfId });
      expect(annotationModel.deleteMany).toHaveBeenCalledWith({ pdfId: pdfId.toString() });
      expect(userModel.updateOne).toHaveBeenCalled();
    });

    it('queues the stored file for OCR', async () => {
      await service.uploadPdf(pdfFile(), userId, dto);
      expect(ocrJobs.request).toHaveBeenCalledWith(pdfId, expect.stringMatching(/^pdfs\//));
    });

    it('writes openedAt on the Recent entry', async () => {
      await service.uploadPdf(pdfFile(), userId, dto);
      expect(recentModel.create).toHaveBeenCalledWith(expect.objectContaining({ openedAt: expect.any(Date) }));
    });

    it('stores a valid preview at thumbnails/<fileId>.<ext>, outside the quota', async () => {
      await service.uploadPdf(pdfFile(undefined, 2048), userId, dto, image(WEBP_BYTES, 'image/webp'));

      const key = `thumbnails/${pdfId.toString()}.webp`;
      expect(aws.uploadFile).toHaveBeenCalledWith(key, WEBP_BYTES, 'image/webp');
      expect(pdfFileModel.updateOne).toHaveBeenCalledWith({ _id: pdfId }, { $set: { thumbnailPath: key } });
      expect(userModel.findOneAndUpdate.mock.calls[0][1]).toEqual({ $inc: { usedStorage: 2048 } });
    });

    it('ignores a preview whose bytes are not the claimed type, and still uploads', async () => {
      await expect(
        service.uploadPdf(pdfFile(), userId, dto, image(Buffer.from('<svg/>'), 'image/webp')),
      ).resolves.toBeDefined();
      expect(aws.uploadFile).toHaveBeenCalledTimes(1);
      expect(pdfFileModel.updateOne).not.toHaveBeenCalled();
    });

    it('still uploads when the preview cannot be stored', async () => {
      aws.uploadFile.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('S3 down'));
      await expect(service.uploadPdf(pdfFile(), userId, dto, image(JPEG_BYTES, 'image/jpeg'))).resolves.toBeDefined();
      expect(pdfFileModel.updateOne).not.toHaveBeenCalled();
    });

    it('deletes the stored preview when a later step fails', async () => {
      pdfFileModel.updateOne.mockRejectedValue(new Error('db down'));
      await expect(service.uploadPdf(pdfFile(), userId, dto, image(JPEG_BYTES, 'image/jpeg'))).rejects.toThrow(
        'db down',
      );
      expect(aws.deleteFile).toHaveBeenCalledWith(`thumbnails/${pdfId.toString()}.jpg`);
    });
  });

  describe('setThumbnail', () => {
    it('stores the preview of a file that has none', async () => {
      const file = { _id: pdfId, thumbnailPath: null };
      await expect(service.setThumbnail(file as never, image(JPEG_BYTES, 'image/jpeg'))).resolves.toEqual({
        thumbnail: true,
      });
      expect(aws.uploadFile).toHaveBeenCalledWith(`thumbnails/${pdfId.toString()}.jpg`, JPEG_BYTES, 'image/jpeg');
    });

    it('keeps an existing preview', async () => {
      const file = { _id: pdfId, thumbnailPath: 'thumbnails/x.webp' };
      await expect(service.setThumbnail(file as never, image(JPEG_BYTES, 'image/jpeg'))).resolves.toEqual({
        thumbnail: false,
      });
      expect(aws.uploadFile).not.toHaveBeenCalled();
    });

    it('refuses an invalid image', async () => {
      const file = { _id: pdfId, thumbnailPath: null };
      await expect(service.setThumbnail(file as never, image(Buffer.from('GIF89a'), 'image/gif'))).rejects.toThrow(
        INVALID_THUMBNAIL,
      );
    });
  });

  describe('getContent', () => {
    it('signs a download URL without touching Recent or notifying the owner', async () => {
      redis.get = jest.fn().mockResolvedValue(null);
      redis.set = jest.fn().mockResolvedValue('OK');
      aws.getPresignedUrl = jest.fn().mockResolvedValue('https://s3.example/file?sig');
      notifications.recordOpen = jest.fn();
      recentModel.updateOne = jest.fn();
      const file = { _id: pdfId, fileName: 'Contract.pdf', fileSize: 812345, storagePath: 'u/contract.pdf' };

      await expect(service.getContent({ file, access: 'View' } as unknown as FileContext)).resolves.toEqual({
        fileId: pdfId.toString(),
        fileName: 'Contract.pdf',
        fileSize: 812345,
        access: 'View',
        url: 'https://s3.example/file?sig',
      });
      expect(redis.set).toHaveBeenCalledWith(pdfId.toString(), 'https://s3.example/file?sig', 'EX', expect.any(Number));
      expect(recentModel.updateOne).not.toHaveBeenCalled();
      expect(notifications.recordOpen).not.toHaveBeenCalled();
    });

    it('reuses the cached URL', async () => {
      redis.get = jest.fn().mockResolvedValue('https://s3.example/cached');
      aws.getPresignedUrl = jest.fn();
      const file = { _id: pdfId, fileName: 'a.pdf', fileSize: 1, storagePath: 'x' };

      await expect(service.getContent({ file, access: 'Owner' } as unknown as FileContext)).resolves.toMatchObject({
        url: 'https://s3.example/cached',
      });
      expect(aws.getPresignedUrl).not.toHaveBeenCalled();
    });
  });

  describe('getSharing', () => {
    it("returns only the share dialog's fields", () => {
      const friend = new Types.ObjectId();
      const file = {
        _id: pdfId,
        fileName: 'a.pdf',
        ownerId: new Types.ObjectId(userId),
        isPublic: true,
        storagePath: 'pdfs/secret.pdf',
        sharedWith: [{ userId: friend, access: 'View' }],
        sharedLink: [{ access: 'Edit', token: 't1', _id: new Types.ObjectId() }],
      };
      expect(service.getSharing(file as never)).toEqual({
        _id: pdfId.toString(),
        fileName: 'a.pdf',
        ownerId: userId,
        isPublic: true,
        sharedWith: [{ userId: friend.toString(), access: 'View' }],
        sharedLink: [{ access: 'Edit', token: 't1' }],
      });
    });
  });

  describe('renameFile', () => {
    it('saves the new name', async () => {
      const file = { fileName: 'old.pdf', save: jest.fn().mockResolvedValue(undefined) };
      await service.renameFile(file as never, 'new.pdf');
      expect(file.fileName).toBe('new.pdf');
      expect(file.save).toHaveBeenCalled();
    });
  });

  describe('sharing notifications', () => {
    const friend = new Types.ObjectId();
    const sharedFile = (sharedWith: { userId: Types.ObjectId; access: string }[] = []) => ({
      _id: pdfId,
      fileName: 'a.pdf',
      ownerId: new Types.ObjectId(userId),
      isPublic: true,
      sharedWith,
      sharedLink: [],
      markModified: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    });
    const request = (access: string) => ({ fileId: pdfId, userId: friend, access }) as never;

    beforeEach(() => {
      userModel.findById = jest.fn().mockResolvedValue({ _id: friend });
      recentModel.updateOne = jest.fn().mockResolvedValue({});
    });

    it('tells the person a file was shared with them, after saving, with the owner as actor', async () => {
      const file = sharedFile();
      await service.addUserPermission(file as never, userId, request('Edit'));

      expect(notifications.notify).toHaveBeenCalledWith({
        type: NotificationType.FILE_SHARED,
        actorId: userId,
        recipients: [friend],
        fileId: pdfId,
        payload: { access: 'Edit' },
      });
      expect(file.save.mock.invocationCallOrder[0]).toBeLessThan(notifications.notify.mock.invocationCallOrder[0]);
    });

    it('tells them their access changed, with the old and new access', async () => {
      await service.addUserPermission(
        sharedFile([{ userId: friend, access: 'View' }]) as never,
        userId,
        request('Edit'),
      );
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.FILE_ACCESS_CHANGED,
          payload: { access: 'Edit', previousAccess: 'View' },
        }),
      );
    });

    it('says nothing when the access is set to what it already was', async () => {
      await service.addUserPermission(
        sharedFile([{ userId: friend, access: 'View' }]) as never,
        userId,
        request('View'),
      );
      expect(notifications.notify).not.toHaveBeenCalled();
    });

    it('tells them their access was removed', async () => {
      await service.addUserPermission(
        sharedFile([{ userId: friend, access: 'View' }]) as never,
        userId,
        request('Remove'),
      );
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.FILE_ACCESS_REMOVED, recipients: [friend] }),
      );
    });

    it('tells everyone who was invited when the file is made private', async () => {
      const other = new Types.ObjectId();
      await service.setIsPublic(
        sharedFile([
          { userId: friend, access: 'View' },
          { userId: other, access: 'Edit' },
        ]) as never,
        false,
      );
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.FILE_ACCESS_REMOVED, recipients: [friend, other] }),
      );
    });
  });

  describe('deleteFile', () => {
    const file = { _id: pdfId, fileSize: 2048, storagePath: 'pdfs/x.pdf', ownerId: userId };

    it('removes the file, its annotations, every Recent entry, the S3 object and gives the storage back', async () => {
      await expect(service.deleteFile(file as never)).resolves.toEqual({ _id: pdfId });

      expect(pdfFileModel.deleteOne).toHaveBeenCalledWith({ _id: pdfId });
      expect(annotationModel.deleteMany).toHaveBeenCalledWith({ pdfId: pdfId.toString() });
      expect(recentModel.deleteMany).toHaveBeenCalledWith({ fileId: pdfId });
      expect(redis.del).toHaveBeenCalledWith(pdfId.toString());
      expect(aws.deleteFile).toHaveBeenCalledWith('pdfs/x.pdf');
      expect(ocrJobs.remove).toHaveBeenCalledWith(pdfId);
      expect(userModel.updateOne).toHaveBeenCalledWith({ _id: userId }, expect.any(Array), { updatePipeline: true });
    });

    it('still finishes the clean-up when one step fails', async () => {
      aws.deleteFile.mockRejectedValue(new Error('S3 down'));
      await expect(service.deleteFile(file as never)).resolves.toEqual({ _id: pdfId });
      expect(recentModel.deleteMany).toHaveBeenCalled();
      expect(userModel.updateOne).toHaveBeenCalled();
    });

    it('deletes the preview too', async () => {
      await service.deleteFile({ ...file, thumbnailPath: 'thumbnails/x.webp' } as never);
      expect(aws.deleteFile).toHaveBeenCalledWith('thumbnails/x.webp');
    });

    it('does not touch the quota when the size is unknown', async () => {
      await service.deleteFile({ ...file, fileSize: undefined } as never);
      expect(userModel.updateOne).not.toHaveBeenCalled();
    });
  });

  describe('mergePdfs', () => {
    const otherOwner = new Types.ObjectId();
    const ownedId = new Types.ObjectId().toString();
    const sharedId = new Types.ObjectId().toString();
    const plan = (parts: unknown[], name = 'Merged – report') => JSON.stringify({ name, parts });
    let files: Record<string, Buffer>;

    const errorOf = async (promise: Promise<unknown>) => {
      try {
        await promise;
      } catch (error) {
        return error as { getStatus: () => number; getResponse: () => Record<string, unknown> };
      }
      throw new Error('expected a rejection');
    };

    beforeEach(async () => {
      files = { [ownedId]: await makePdf([101, 102]), [sharedId]: await makePdf([201, 202, 203]) };
      pdfFileModel.findById = jest.fn((id: string) =>
        Promise.resolve(
          id === ownedId
            ? { _id: id, ownerId: userId, storagePath: `pdfs/${id}`, isPublic: false, sharedWith: [], sharedLink: [] }
            : id === sharedId
              ? {
                  _id: id,
                  ownerId: otherOwner,
                  storagePath: `pdfs/${id}`,
                  isPublic: true,
                  sharedWith: [{ userId, access: 'View' }],
                  sharedLink: [],
                }
              : null,
        ),
      );
      aws.getFile = jest.fn((key: string) => {
        const id = key.replace('pdfs/', '');
        return Promise.resolve({ transformToByteArray: () => Promise.resolve(new Uint8Array(files[id])) });
      });
    });

    it('combines owned, shared (View) and uploaded files in plan order, with page ranges', async () => {
      const local = await makePdf([301]);
      await service.mergePdfs(
        userId,
        plan([
          { source: 'file', fileId: sharedId, pages: '1, 3' },
          { source: 'upload', index: 0 },
          { source: 'file', fileId: ownedId },
        ]),
        [upload(local)],
      );

      const [, bytes] = aws.uploadFile.mock.calls[0] as [string, Buffer];
      const merged = await PDFDocument.load(bytes);
      expect(merged.getPages().map((page) => page.getWidth())).toEqual([201, 203, 301, 101, 102]);
    });

    it('stores the result as a private file of the caller, in My documents, counted once', async () => {
      await service.mergePdfs(
        userId,
        plan([
          { source: 'file', fileId: ownedId },
          { source: 'file', fileId: sharedId },
        ]),
      );

      expect(pdfFileModel.create).toHaveBeenCalledWith(
        expect.objectContaining({ ownerId: userId, fileName: 'Merged – report.pdf', folderId: null }),
      );
      expect(pdfFileModel.create.mock.calls[0][0]).not.toHaveProperty('sharedWith');
      expect(userModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
    });

    it('gives the storage back when S3 fails', async () => {
      aws.uploadFile.mockRejectedValue(new Error('S3 down'));
      await expect(
        service.mergePdfs(
          userId,
          plan([
            { source: 'file', fileId: ownedId },
            { source: 'file', fileId: ownedId },
          ]),
        ),
      ).rejects.toThrow('S3 down');
      expect(userModel.updateOne).toHaveBeenCalledWith(
        { _id: userId },
        { $inc: { usedStorage: expect.any(Number) as number } },
      );
    });

    it('names the part the caller cannot open', async () => {
      const stranger = new Types.ObjectId().toString();
      files[stranger] = await makePdf([1]);
      pdfFileModel.findById.mockImplementation((id: string) =>
        Promise.resolve(
          id === stranger
            ? {
                _id: id,
                ownerId: otherOwner,
                storagePath: `pdfs/${id}`,
                isPublic: true,
                sharedWith: [],
                sharedLink: [],
              }
            : null,
        ),
      );
      const forbidden = await errorOf(
        service.mergePdfs(
          userId,
          plan([
            { source: 'upload', index: 0 },
            { source: 'file', fileId: stranger },
          ]),
          [upload(await makePdf([1]))],
        ),
      );
      expect(forbidden.getStatus()).toBe(403);
      expect(forbidden.getResponse()).toMatchObject({ message: NO_PERMISSION, part: 1 });

      const missing = await errorOf(
        service.mergePdfs(
          userId,
          plan([
            { source: 'file', fileId: new Types.ObjectId().toString() },
            { source: 'file', fileId: stranger },
          ]),
        ),
      );
      expect(missing.getResponse()).toMatchObject({ message: FILE_NOT_FOUND, part: 0 });
    });

    it('refuses a password-protected or damaged PDF, naming it', async () => {
      const locked = await errorOf(
        service.mergePdfs(
          userId,
          plan([
            { source: 'file', fileId: ownedId },
            { source: 'upload', index: 0 },
          ]),
          [upload(await makePdf([1], true))],
        ),
      );
      expect(locked.getStatus()).toBe(422);
      expect(locked.getResponse()).toMatchObject({ message: PASSWORD_PROTECTED_PDF, part: 1 });

      const damaged = await errorOf(
        service.mergePdfs(
          userId,
          plan([
            { source: 'upload', index: 0 },
            { source: 'file', fileId: ownedId },
          ]),
          [upload(Buffer.from('%PDF-1.7 nothing else', 'latin1'))],
        ),
      );
      expect(damaged.getResponse()).toMatchObject({ message: DAMAGED_PDF, part: 0 });
    });

    it('refuses a range past the end with the page count', async () => {
      const error = await errorOf(
        service.mergePdfs(
          userId,
          plan([
            { source: 'file', fileId: ownedId },
            { source: 'file', fileId: ownedId, pages: '2-5' },
          ]),
        ),
      );
      expect(error.getStatus()).toBe(400);
      expect(error.getResponse()).toMatchObject({ message: INVALID_PAGE_RANGE, part: 1, pageCount: 2 });
    });

    it(`refuses more than ${MERGE_MAX_PAGES} pages`, async () => {
      files[ownedId] = await makePdf(Array.from({ length: 300 }, () => 10));
      const error = await errorOf(
        service.mergePdfs(
          userId,
          plan([
            { source: 'file', fileId: ownedId },
            { source: 'file', fileId: ownedId },
          ]),
        ),
      );
      expect(error.getResponse()).toMatchObject({ message: TOO_MANY_PAGES, part: 1 });
      expect(aws.uploadFile).not.toHaveBeenCalled();
    });

    it.each([
      ['not JSON', '{'],
      ['one file', plan([{ source: 'file', fileId: ownedId }])],
      ['eleven files', plan(Array.from({ length: 11 }, () => ({ source: 'file', fileId: ownedId })))],
      [
        'no name',
        plan(
          [
            { source: 'file', fileId: ownedId },
            { source: 'file', fileId: ownedId },
          ],
          '  ',
        ),
      ],
      [
        'an unknown field',
        plan([
          { source: 'file', fileId: ownedId, rotate: 90 },
          { source: 'file', fileId: ownedId },
        ]),
      ],
    ])('refuses a plan with %s', async (_, raw) => {
      await expect(service.mergePdfs(userId, raw)).rejects.toThrow(INVALID_MERGE_PLAN);
    });

    it('refuses an upload index with no file', async () => {
      await expect(
        service.mergePdfs(
          userId,
          plan([
            { source: 'upload', index: 3 },
            { source: 'file', fileId: ownedId },
          ]),
        ),
      ).rejects.toThrow(NO_FILE_UPLOADED);
    });
  });
});

describe('pdf-upload', () => {
  it('recognises the PDF signature', () => {
    expect(isPdfBuffer(Buffer.from('%PDF-1.4'))).toBe(true);
    expect(isPdfBuffer(Buffer.from('<html>'))).toBe(false);
    expect(isPdfBuffer(undefined)).toBe(false);
  });

  it('only lets PDFs through Multer', () => {
    const callback = jest.fn();
    const filter = PDF_UPLOAD_OPTIONS.fileFilter!;
    filter({}, { mimetype: 'image/png' } as Express.Multer.File, callback);
    expect(callback).toHaveBeenCalledWith(expect.any(BadRequestException), false);

    filter({}, { mimetype: 'application/pdf' } as Express.Multer.File, callback);
    expect(callback).toHaveBeenLastCalledWith(null, true);
  });
});

describe('thumbnailExtension', () => {
  it('accepts WebP and JPEG whose bytes match the type', () => {
    expect(thumbnailExtension(image(WEBP_BYTES, 'image/webp'))).toBe('webp');
    expect(thumbnailExtension(image(JPEG_BYTES, 'image/jpeg'))).toBe('jpg');
  });

  it('refuses other types, mismatched bytes and images over 100 KB', () => {
    expect(thumbnailExtension(image(JPEG_BYTES, 'image/png'))).toBeUndefined();
    expect(thumbnailExtension(image(JPEG_BYTES, 'image/webp'))).toBeUndefined();
    expect(thumbnailExtension(image(JPEG_BYTES, 'image/jpeg', MAX_THUMBNAIL_SIZE_BYTES + 1))).toBeUndefined();
    expect(thumbnailExtension(undefined)).toBeUndefined();
  });

  it('drops a preview of another type in Multer instead of failing the upload', () => {
    const callback = jest.fn();
    PDF_UPLOAD_OPTIONS.fileFilter!({}, { fieldname: 'thumbnail', mimetype: 'image/png' } as never, callback);
    expect(callback).toHaveBeenCalledWith(null, false);
  });
});
