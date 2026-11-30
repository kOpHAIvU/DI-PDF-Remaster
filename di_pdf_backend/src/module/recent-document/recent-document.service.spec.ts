import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';

import { mockModel } from '@/common/testing/mock-providers';

import { RecentDocumentService } from './recent-document.service';
import { RecentDocument } from './schemas/recent-document.schema';
import { FILE_NOT_FOUND } from '../pdf-files/pdf-files.constants';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { User } from '../user/schemas/user.schema';

describe('RecentDocumentService', () => {
  let service: RecentDocumentService;
  let recentModel: { deleteOne: jest.Mock };

  beforeEach(async () => {
    recentModel = { deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecentDocumentService,
        { provide: getModelToken(RecentDocument.name), useValue: recentModel },
        mockModel(PdfFile.name),
        mockModel(User.name),
      ],
    }).compile();

    service = module.get<RecentDocumentService>(RecentDocumentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('remove', () => {
    const fileId = new Types.ObjectId().toString();
    const userId = new Types.ObjectId().toString();

    it("deletes only the caller's entry for that file", async () => {
      await expect(service.remove(fileId, userId)).resolves.toEqual({ removed: true });
      expect(recentModel.deleteOne).toHaveBeenCalledWith({
        fileId: new Types.ObjectId(fileId),
        userId: new Types.ObjectId(userId),
      });
    });

    it('reports when there was nothing to remove', async () => {
      recentModel.deleteOne.mockResolvedValue({ deletedCount: 0 });
      await expect(service.remove(fileId, userId)).resolves.toEqual({ removed: false });
    });

    it('refuses a malformed file id', async () => {
      await expect(service.remove('nope', userId)).rejects.toThrow(FILE_NOT_FOUND);
      expect(recentModel.deleteOne).not.toHaveBeenCalled();
    });
  });
});
