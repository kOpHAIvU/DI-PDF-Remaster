import { Test, TestingModule } from '@nestjs/testing';

import { mockModel } from '@/common/testing/mock-providers';

import { RecentDocumentService } from './recent-document.service';
import { RecentDocument } from './schemas/recent-document.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { User } from '../user/schemas/user.schema';

describe('RecentDocumentService', () => {
  let service: RecentDocumentService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RecentDocumentService, mockModel(RecentDocument.name), mockModel(PdfFile.name), mockModel(User.name)],
    }).compile();

    service = module.get<RecentDocumentService>(RecentDocumentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
