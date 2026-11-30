import { Test, TestingModule } from '@nestjs/testing';

import { mockModel, mockProvider } from '@/common/testing/mock-providers';

import { AnnotationsService } from './annotations.service';
import { Annotation } from './schemas/annotation.schema';

describe('AnnotationsService', () => {
  let service: AnnotationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AnnotationsService, mockModel(Annotation.name), mockProvider('REDIS_CLIENT')],
    }).compile();

    service = module.get<AnnotationsService>(AnnotationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
