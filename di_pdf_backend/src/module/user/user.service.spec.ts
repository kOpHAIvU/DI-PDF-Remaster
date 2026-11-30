import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';

import { mockModel, mockProvider } from '@/common/testing/mock-providers';

import { User } from './schemas/user.schema';
import { UserService } from './user.service';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

describe('UserService', () => {
  let service: UserService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        mockModel(PdfFile.name),
        mockModel(User.name),
        mockProvider(JwtService),
        mockProvider('EMAIL_SERVICE'),
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
