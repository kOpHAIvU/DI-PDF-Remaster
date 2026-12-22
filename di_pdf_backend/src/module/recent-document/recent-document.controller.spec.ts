import { Test, TestingModule } from '@nestjs/testing';

import { PaginationDto2 } from '@/common/dto/pagination2.dto';

import { CreateRecentDocumentDto } from './dto/create-recent-document.dto';
import { RecentDocumentController } from './recent-document.controller';
import { RecentDocumentService } from './recent-document.service';
import { FileAccessGuard } from '../pdf-files/file-access.guard';

describe('RecentDocumentController', () => {
  let controller: RecentDocumentController;

  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RecentDocumentController],
      providers: [{ provide: RecentDocumentService, useValue: mockService }],
    })
      .overrideGuard(FileAccessGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RecentDocumentController>(RecentDocumentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should call service.create with fileId and userId', async () => {
      const dto: CreateRecentDocumentDto = { fileId: 'abc123' };
      const req = { user: { _id: 'user123', username: 'u' } };
      const mockResult = { fileId: dto.fileId, userId: req.user._id };

      mockService.create.mockResolvedValue(mockResult);

      const result = await controller.create(dto, req);

      expect(result).toEqual(mockResult);
      expect(mockService.create).toHaveBeenCalledWith(dto.fileId, req.user._id);
    });
  });

  describe('findAll', () => {
    it('should return paginated recent documents', async () => {
      const pagination: PaginationDto2 = { page: 1, limit: 10, isDesc: 'true' };
      const req = { user: { _id: 'user123', username: 'u' } };
      const mockResult = {
        returnData: [],
        totalRecords: 0,
        totalPages: 0,
      };

      mockService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(pagination, req);

      expect(result).toEqual(mockResult);
      expect(mockService.findAll).toHaveBeenCalledWith(pagination, req.user._id);
    });
  });

  describe('remove', () => {
    it("removes the file from the caller's Recent list", async () => {
      const req = { user: { _id: 'user123', username: 'u' } };
      mockService.remove.mockResolvedValue({ removed: true });

      await expect(controller.remove('file123', req)).resolves.toEqual({ removed: true });
      expect(mockService.remove).toHaveBeenCalledWith('file123', req.user._id);
    });
  });
});
