import { BadRequestException, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';

import { hashTokenHelper } from '@/common/helpers/util';
import { User } from '@/module/user/schemas/user.schema';

import {
  ACCESS_TOKEN_PREFIX,
  INVALID_ACCESS_TOKEN_MESSAGE,
  LAST_USED_RESOLUTION_MS,
  MAX_ACTIVE_ACCESS_TOKENS,
} from './access-tokens.constants';
import { AccessTokensService } from './access-tokens.service';
import { AccessTokenScope } from './access-tokens.types';
import { AccessToken } from './schemas/access-token.schema';

const userId = new Types.ObjectId();
const DAY = 24 * 60 * 60 * 1000;

describe('AccessTokensService', () => {
  let service: AccessTokensService;
  let tokenModel: Record<string, jest.Mock>;
  let userModel: { findById: jest.Mock };

  const record = (overrides: Record<string, unknown> = {}) => ({
    _id: new Types.ObjectId(),
    userId,
    name: 'Claude Desktop',
    lastFour: 'abcd',
    scope: AccessTokenScope.READ,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 30 * DAY),
    lastUsedAt: null,
    ...overrides,
  });

  beforeEach(async () => {
    tokenModel = {
      countDocuments: jest.fn().mockResolvedValue(0),
      create: jest
        .fn()
        .mockImplementation(async (doc) => ({ _id: new Types.ObjectId(), createdAt: new Date(), ...doc })),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 2 }),
      findOne: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({}),
      find: jest.fn(),
    };
    const lean = jest.fn().mockResolvedValue({ gmail: 'me@example.com' });
    userModel = { findById: jest.fn().mockReturnValue({ select: () => ({ lean }) }) };

    const module = await Test.createTestingModule({
      providers: [
        AccessTokensService,
        { provide: getModelToken(AccessToken.name), useValue: tokenModel },
        { provide: getModelToken(User.name), useValue: userModel },
      ],
    }).compile();
    service = module.get(AccessTokensService);
  });

  describe('create', () => {
    it('answers the secret once and stores only its hash and last 4 characters', async () => {
      const created = await service.create(userId.toString(), { name: '  Claude Desktop ', expiresInDays: 90 });

      expect(created.token).toMatch(new RegExp(`^${ACCESS_TOKEN_PREFIX}[A-Za-z0-9_-]{43}$`));
      const stored = tokenModel.create.mock.calls[0][0];
      expect(stored.tokenHash).toBe(hashTokenHelper(created.token));
      expect(stored).not.toHaveProperty('token');
      expect(stored.lastFour).toBe(created.token.slice(-4));
      expect(stored.name).toBe('Claude Desktop');
      expect(stored.scope).toBe(AccessTokenScope.READ);
      const days = (stored.expiresAt.getTime() - Date.now()) / DAY;
      expect(days).toBeGreaterThan(89.9);
      expect(days).toBeLessThanOrEqual(90);
      expect(created).not.toHaveProperty('tokenHash');
    });

    it(`refuses an 11th active token`, async () => {
      tokenModel.countDocuments.mockResolvedValue(MAX_ACTIVE_ACCESS_TOKENS);
      await expect(service.create(userId.toString(), { name: 'x', expiresInDays: 30 })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(tokenModel.countDocuments.mock.calls[0][0].expiresAt.$gt).toBeInstanceOf(Date);
      expect(tokenModel.create).not.toHaveBeenCalled();
    });

    it('refuses a blank name', async () => {
      await expect(service.create(userId.toString(), { name: '   ', expiresInDays: 30 })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('list', () => {
    it('never answers the hash', async () => {
      const lean = jest.fn().mockResolvedValue([{ ...record(), tokenHash: 'secret-hash' }]);
      tokenModel.find.mockReturnValue({ sort: () => ({ lean }) });

      const { items, limit } = await service.list(userId.toString());
      expect(limit).toBe(MAX_ACTIVE_ACCESS_TOKENS);
      expect(items).toHaveLength(1);
      expect(JSON.stringify(items)).not.toContain('secret-hash');
    });
  });

  describe('revoke', () => {
    it("deletes only the caller's token", async () => {
      const id = new Types.ObjectId().toString();
      await expect(service.revoke(userId.toString(), id)).resolves.toEqual({ revoked: true });
      const [filter] = tokenModel.deleteOne.mock.calls[0];
      expect(filter._id.toString()).toBe(id);
      expect(filter.userId.toString()).toBe(userId.toString());
    });

    it('answers 404 for a malformed id or a token of someone else', async () => {
      await expect(service.revoke(userId.toString(), 'nope')).rejects.toBeInstanceOf(NotFoundException);
      tokenModel.deleteOne.mockResolvedValue({ deletedCount: 0 });
      await expect(service.revoke(userId.toString(), new Types.ObjectId().toString())).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('revokes all tokens of a user', async () => {
      await service.revokeAll(userId);
      expect(tokenModel.deleteMany.mock.calls[0][0].userId.toString()).toBe(userId.toString());
    });
  });

  describe('authenticate', () => {
    it('looks the token up by hash and returns the JWT-shaped user', async () => {
      const token = `${ACCESS_TOKEN_PREFIX}abc`;
      const row = record();
      tokenModel.findOne.mockResolvedValue(row);

      const user = await service.authenticate(token);
      expect(tokenModel.findOne).toHaveBeenCalledWith({ tokenHash: hashTokenHelper(token) });
      expect(user).toEqual({
        _id: userId.toString(),
        username: 'me@example.com',
        accessToken: { id: row._id.toString(), name: row.name, scope: AccessTokenScope.READ, expiresAt: row.expiresAt },
      });
      expect(tokenModel.updateOne).toHaveBeenCalledTimes(1);
    });

    it('answers 401 for an unknown, expired or orphaned token', async () => {
      tokenModel.findOne.mockResolvedValue(null);
      await expect(service.authenticate('dipdf_pat_x')).rejects.toThrow(
        new UnauthorizedException(INVALID_ACCESS_TOKEN_MESSAGE),
      );

      tokenModel.findOne.mockResolvedValue(record({ expiresAt: new Date(Date.now() - 1000) }));
      await expect(service.authenticate('dipdf_pat_x')).rejects.toBeInstanceOf(UnauthorizedException);

      tokenModel.findOne.mockResolvedValue(record());
      userModel.findById.mockReturnValue({ select: () => ({ lean: jest.fn().mockResolvedValue(null) }) });
      await expect(service.authenticate('dipdf_pat_x')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('updates "last used" at most once an hour', async () => {
      tokenModel.findOne.mockResolvedValue(record({ lastUsedAt: new Date(Date.now() - LAST_USED_RESOLUTION_MS / 2) }));
      await service.authenticate('dipdf_pat_x');
      expect(tokenModel.updateOne).not.toHaveBeenCalled();

      tokenModel.findOne.mockResolvedValue(record({ lastUsedAt: new Date(Date.now() - LAST_USED_RESOLUTION_MS - 1) }));
      await service.authenticate('dipdf_pat_x');
      expect(tokenModel.updateOne).toHaveBeenCalledTimes(1);
    });

    it('still lets the request through when "last used" cannot be written', async () => {
      tokenModel.findOne.mockResolvedValue(record());
      tokenModel.updateOne.mockRejectedValue(new Error('down'));
      await expect(service.authenticate('dipdf_pat_x')).resolves.toMatchObject({ _id: userId.toString() });
    });
  });

  describe('current', () => {
    it('answers the token in use, and 403 to a JWT', () => {
      const accessToken = { id: 't', name: 'n', scope: AccessTokenScope.READ, expiresAt: new Date() };
      expect(service.current({ _id: 'u', username: 'x', accessToken })).toBe(accessToken);
      expect(() => service.current({ _id: 'u', username: 'x' })).toThrow(ForbiddenException);
    });
  });

  it('recognises access tokens by their prefix', () => {
    expect(AccessTokensService.isAccessToken('dipdf_pat_abc')).toBe(true);
    expect(AccessTokensService.isAccessToken('eyJhbGciOi...')).toBe(false);
    expect(AccessTokensService.isAccessToken(undefined)).toBe(false);
  });
});
