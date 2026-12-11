import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';

import { mockModel, mockProvider } from '@/common/testing/mock-providers';
import { EmailQueue } from '@/mail/email-queue.service';

import { User } from './schemas/user.schema';
import { PRIVATE_USER_FIELDS } from './user.constants';
import { UserService } from './user.service';
import { STORAGE_LIMIT_BYTES } from '../pdf-files/pdf-files.constants';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

const userId = new Types.ObjectId().toString();

describe('UserService', () => {
  let service: UserService;
  let select: jest.Mock;
  let userModel: { findById: jest.Mock; findOne: jest.Mock };
  let jwtService: { sign: jest.Mock };

  beforeEach(async () => {
    select = jest.fn();
    userModel = { findById: jest.fn().mockReturnValue({ select }), findOne: jest.fn() };
    jwtService = { sign: jest.fn().mockReturnValue('signed-jwt') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        mockModel(PdfFile.name),
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: JwtService, useValue: jwtService },
        mockProvider(EmailQueue),
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getProfile', () => {
    it('leaves out the password hash and activation-code state', async () => {
      select.mockResolvedValue({ _id: userId });
      await service.getProfile(userId);
      expect(select).toHaveBeenCalledWith(PRIVATE_USER_FIELDS);
      expect(PRIVATE_USER_FIELDS).toContain('-password');
    });
  });

  describe('getStorageUsage', () => {
    it('returns the bytes used and the quota', async () => {
      select.mockResolvedValue({ usedStorage: 1234 });
      await expect(service.getStorageUsage(userId)).resolves.toEqual({ used: 1234, limit: STORAGE_LIMIT_BYTES });
    });

    it('counts an account without the field as empty', async () => {
      select.mockResolvedValue({});
      await expect(service.getStorageUsage(userId)).resolves.toEqual({ used: 0, limit: STORAGE_LIMIT_BYTES });
    });

    it('refuses an unknown user', async () => {
      select.mockResolvedValue(null);
      await expect(service.getStorageUsage(userId)).rejects.toThrow('User not found.');
    });
  });

  describe('handleActiveAccount', () => {
    const inactiveUser = () => ({
      _id: userId,
      gmail: 'anna@example.com',
      isActive: false,
      codeId: 'code-1',
      codeExpired: new Date(Date.now() + 60_000),
      save: jest.fn(),
    });

    it('activates the account, keeps the code and signs the user in', async () => {
      const user = inactiveUser();
      userModel.findOne.mockResolvedValue(user);
      await expect(service.handleActiveAccount('code-1')).resolves.toEqual({ access_token: 'signed-jwt' });
      expect(user.isActive).toBe(true);
      expect(user.codeId).toBe('code-1');
      expect(user.codeExpired).toBeNull();
      expect(user.save).toHaveBeenCalled();
    });

    it('answers "already active" without a token when the link is opened again', async () => {
      const user = { ...inactiveUser(), isActive: true, codeExpired: null };
      userModel.findOne.mockResolvedValue(user);
      await expect(service.handleActiveAccount('code-1')).resolves.toEqual({ alreadyActive: true });
      expect(jwtService.sign).not.toHaveBeenCalled();
      expect(user.save).not.toHaveBeenCalled();
    });

    it('refuses an unknown code', async () => {
      userModel.findOne.mockResolvedValue(null);
      await expect(service.handleActiveAccount('nope')).rejects.toThrow();
    });
  });
});
