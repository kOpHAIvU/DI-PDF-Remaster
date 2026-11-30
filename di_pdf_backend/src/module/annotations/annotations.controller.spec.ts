import { Test, TestingModule } from '@nestjs/testing';

import { mockProvider } from '@/common/testing/mock-providers';

import { AnnotationsController } from './annotations.controller';
import { AnnotationsService } from './annotations.service';
import { FileAccessGuard } from '../pdf-files/file-access.guard';

describe('AnnotationsController', () => {
  let controller: AnnotationsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnnotationsController],
      providers: [mockProvider(AnnotationsService)],
    })
      .overrideGuard(FileAccessGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnnotationsController>(AnnotationsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
