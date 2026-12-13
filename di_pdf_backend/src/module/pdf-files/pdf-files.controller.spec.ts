import { Test, TestingModule } from '@nestjs/testing';
import { MailerService } from '@nestjs-modules/mailer';

import { FileAccessGuard } from './file-access.guard';
import { PdfFilesController } from './pdf-files.controller';
import { PdfFilesService } from './pdf-files.service';

describe('PdfFilesController', () => {
  let controller: PdfFilesController;
  let pdfFilesService: Partial<Record<keyof PdfFilesService, jest.Mock>>;
  let mailerService: Partial<MailerService>;

  const mockPdfFilesService = {
    uploadPdf: jest.fn(),
    getPdf: jest.fn(),
    setIsPublic: jest.fn(),
    addUserPermission: jest.fn(),
    addLinkPermission: jest.fn(),
    removeUserPermission: jest.fn(),
    removeLinkPermission: jest.fn(),
  };

  beforeEach(async () => {
    pdfFilesService = {
      uploadPdf: jest.fn(),
      getPdf: jest.fn(),
      setIsPublic: jest.fn(),
      addUserPermission: jest.fn(),
      addLinkPermission: jest.fn(),
      removeUserPermission: jest.fn(),
      removeLinkPermission: jest.fn(),
    };

    const mockCacheManager = {
      get: jest.fn(),
      set: jest.fn(),
    };

    mailerService = {
      sendMail: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PdfFilesController],
      providers: [
        { provide: PdfFilesService, useValue: pdfFilesService },
        { provide: 'CACHE_MANAGER', useValue: mockCacheManager },
        { provide: MailerService, useValue: mailerService },
      ],
    })
      .overrideGuard(FileAccessGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PdfFilesController>(PdfFilesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getPdf', () => {
    it('should call pdfFiesService.getPdf and return file,owner,annotation,access permission data', async () => {
      const fileId = '1';
      const ownerId = '1';
      const access = 'Owner';
      const mockPdfFile = {
        file: { _id: fileId, fileName: '123.pdf' },
        owner: { _id: ownerId, gmail: 'test@gmail.com' },
        annotations: [],
        access,
      };
      mockPdfFilesService.getPdf.mockRejectedValue(mockPdfFile);
    });
  });
});
