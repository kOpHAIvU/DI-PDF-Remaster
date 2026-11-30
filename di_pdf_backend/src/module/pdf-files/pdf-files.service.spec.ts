import { Test, TestingModule } from '@nestjs/testing';

import { AwsService } from '@/aws/aws.service';
import { mockModel, mockProvider } from '@/common/testing/mock-providers';

import { PdfFilesService } from './pdf-files.service';
import { PdfFile } from './schemas/pdf-file.schema';
import { Annotation } from '../annotations/schemas/annotation.schema';
import { RecentDocument } from '../recent-document/schemas/recent-document.schema';
import { User } from '../user/schemas/user.schema';

describe('PdfFilesService', () => {
  let service: PdfFilesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PdfFilesService,
        mockModel(PdfFile.name),
        mockModel(User.name),
        mockModel(Annotation.name),
        mockModel(RecentDocument.name),
        mockProvider('REDIS_CLIENT'),
        mockProvider('EMAIL_SERVICE'),
        mockProvider(AwsService),
      ],
    }).compile();

    service = module.get<PdfFilesService>(PdfFilesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
