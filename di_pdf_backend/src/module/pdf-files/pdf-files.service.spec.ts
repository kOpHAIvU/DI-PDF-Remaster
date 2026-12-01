import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';

import { AwsService } from '@/aws/aws.service';
import { mockProvider } from '@/common/testing/mock-providers';

import { CreatePdfFileDto } from './dto/create-pdf-file.dto';
import {
  NO_FILE_UPLOADED,
  ONLY_PDF_ALLOWED,
  OUT_OF_STORAGE,
  STORAGE_LIMIT_BYTES,
  USER_NOT_FOUND,
} from './pdf-files.constants';
import { PdfFilesService } from './pdf-files.service';
import { isPdfBuffer, PDF_UPLOAD_OPTIONS } from './pdf-upload';
import { PdfFile } from './schemas/pdf-file.schema';
import { EMPTY_XFDF } from '../annotations/annotations.constants';
import { Annotation } from '../annotations/schemas/annotation.schema';
import { RecentDocument } from '../recent-document/schemas/recent-document.schema';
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

describe('PdfFilesService', () => {
  let service: PdfFilesService;
  let userModel: Record<string, jest.Mock>;
  let pdfFileModel: Record<string, jest.Mock>;
  let recentModel: Record<string, jest.Mock>;
  let annotationModel: Record<string, jest.Mock>;
  let aws: Record<string, jest.Mock>;
  let redis: Record<string, jest.Mock>;

  beforeEach(async () => {
    userModel = {
      findOneAndUpdate: jest.fn().mockResolvedValue({ _id: userId }),
      updateOne: jest.fn().mockResolvedValue({}),
      exists: jest.fn().mockResolvedValue({ _id: userId }),
    };
    pdfFileModel = {
      create: jest.fn().mockResolvedValue({ _id: pdfId }),
      deleteOne: jest.fn().mockResolvedValue({}),
    };
    recentModel = { create: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) };
    annotationModel = { create: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) };
    redis = { del: jest.fn().mockResolvedValue(1) };
    aws = { uploadFile: jest.fn().mockResolvedValue({}), deleteFile: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PdfFilesService,
        { provide: getModelToken(PdfFile.name), useValue: pdfFileModel },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: getModelToken(Annotation.name), useValue: annotationModel },
        { provide: getModelToken(RecentDocument.name), useValue: recentModel },
        { provide: 'REDIS_CLIENT', useValue: redis },
        mockProvider('EMAIL_SERVICE'),
        { provide: AwsService, useValue: aws },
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

    it('starts the file with an empty annotation document', async () => {
      await service.uploadPdf(pdfFile(), userId, dto);
      expect(annotationModel.create).toHaveBeenCalledWith({ pdfId, xfdf: EMPTY_XFDF });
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
      expect(annotationModel.deleteMany).toHaveBeenCalledWith({ pdfId });
      expect(userModel.updateOne).toHaveBeenCalled();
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

  describe('deleteFile', () => {
    const file = { _id: pdfId, fileSize: 2048, storagePath: 'pdfs/x.pdf', ownerId: userId };

    it('removes the file, its annotations, every Recent entry, the S3 object and gives the storage back', async () => {
      await expect(service.deleteFile(file as never)).resolves.toEqual({ _id: pdfId });

      expect(pdfFileModel.deleteOne).toHaveBeenCalledWith({ _id: pdfId });
      expect(annotationModel.deleteMany).toHaveBeenCalledWith({ pdfId });
      expect(recentModel.deleteMany).toHaveBeenCalledWith({ fileId: pdfId });
      expect(redis.del).toHaveBeenCalledWith(pdfId.toString());
      expect(aws.deleteFile).toHaveBeenCalledWith('pdfs/x.pdf');
      expect(userModel.updateOne).toHaveBeenCalledWith({ _id: userId }, expect.any(Array));
    });

    it('still finishes the clean-up when one step fails', async () => {
      aws.deleteFile.mockRejectedValue(new Error('S3 down'));
      await expect(service.deleteFile(file as never)).resolves.toEqual({ _id: pdfId });
      expect(recentModel.deleteMany).toHaveBeenCalled();
      expect(userModel.updateOne).toHaveBeenCalled();
    });

    it('does not touch the quota when the size is unknown', async () => {
      await service.deleteFile({ ...file, fileSize: undefined } as never);
      expect(userModel.updateOne).not.toHaveBeenCalled();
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
