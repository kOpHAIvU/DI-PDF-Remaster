import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcrypt';

import { hashTokenHelper } from '@/common/helpers/util';
import { mockProvider } from '@/common/testing/mock-providers';
import { EmailQueue } from '@/mail/email-queue.service';
import { EMAIL_PATTERN } from '@/mail/email.constants';
import { AccessTokensService } from '@/module/access-tokens/access-tokens.service';
import { SecurityNotifier } from '@/module/notifications/security-notifier.service';
import { User } from '@/module/user/schemas/user.schema';
import { UserService } from '@/module/user/user.service';

import {
  GOOGLE_ACCOUNT_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  INVALID_RESET_LINK_MESSAGE,
  SAME_PASSWORD_MESSAGE,
  STRONG_PASSWORD_PATTERN,
  WRONG_CURRENT_PASSWORD_MESSAGE,
} from './auth.constants';
import { AuthService } from './auth.service';

const CURRENT = 'Current1!';
const NEXT = 'Another2@';

describe('AuthService (passwords)', () => {
  let service: AuthService;
  let userModel: { findById: jest.Mock; findOneAndUpdate: jest.Mock };
  let client: { send: jest.Mock };
  let security: { signedIn: jest.Mock; passwordChanged: jest.Mock };
  let accessTokens: { revokeAll: jest.Mock };

  beforeEach(async () => {
    userModel = { findById: jest.fn(), findOneAndUpdate: jest.fn() };
    client = { send: jest.fn() };
    security = { signedIn: jest.fn(), passwordChanged: jest.fn() };
    accessTokens = { revokeAll: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        mockProvider(UserService),
        mockProvider(JwtService),
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: EmailQueue, useValue: client },
        { provide: SecurityNotifier, useValue: security },
        { provide: AccessTokensService, useValue: accessTokens },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('changePassword', () => {
    const account = async (overrides: Record<string, unknown> = {}) => ({
      accountType: 'DEFAULT',
      password: await bcrypt.hash(CURRENT, 4),
      resetTokenHash: 'pending',
      resetTokenExpired: new Date(),
      save: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    });

    it('stores a new hash and cancels a pending reset link', async () => {
      const user = await account();
      userModel.findById.mockResolvedValue(user);

      await expect(service.changePassword('u1', { currentPassword: CURRENT, newPassword: NEXT })).resolves.toEqual({
        changed: true,
      });
      expect(await bcrypt.compare(NEXT, user.password)).toBe(true);
      expect(user.resetTokenHash).toBeNull();
      expect(user.save).toHaveBeenCalled();
      expect(security.passwordChanged).toHaveBeenCalledTimes(1);
      expect(accessTokens.revokeAll).toHaveBeenCalledTimes(1);
    });

    it('refuses a wrong current password', async () => {
      userModel.findById.mockResolvedValue(await account());
      await expect(service.changePassword('u1', { currentPassword: 'Wrong1!x', newPassword: NEXT })).rejects.toThrow(
        WRONG_CURRENT_PASSWORD_MESSAGE,
      );
    });

    it('refuses the same password', async () => {
      userModel.findById.mockResolvedValue(await account());
      await expect(service.changePassword('u1', { currentPassword: CURRENT, newPassword: CURRENT })).rejects.toThrow(
        SAME_PASSWORD_MESSAGE,
      );
    });

    it('refuses Google accounts', async () => {
      userModel.findById.mockResolvedValue(await account({ accountType: 'GMAIL' }));
      await expect(service.changePassword('u1', { currentPassword: CURRENT, newPassword: NEXT })).rejects.toThrow(
        GOOGLE_ACCOUNT_MESSAGE,
      );
    });
  });

  describe('login', () => {
    const login = (password = CURRENT) => service.login({ gmail: 'a@b.co', password });
    const userService = { findByGmail: jest.fn() };
    const findByGmail = (user: unknown) => userService.findByGmail.mockResolvedValue(user);

    beforeEach(async () => {
      const module = await Test.createTestingModule({
        providers: [
          AuthService,
          { provide: UserService, useValue: userService },
          { provide: JwtService, useValue: { sign: jest.fn().mockReturnValue('jwt') } },
          { provide: getModelToken(User.name), useValue: userModel },
          { provide: EmailQueue, useValue: client },
          { provide: SecurityNotifier, useValue: security },
          { provide: AccessTokensService, useValue: accessTokens },
        ],
      }).compile();
      service = module.get<AuthService>(AuthService);
    });

    it('answers an unknown email and a wrong password the same way', async () => {
      findByGmail(null);
      await expect(login()).rejects.toThrow(INVALID_CREDENTIALS_MESSAGE);

      findByGmail({ accountType: 'DEFAULT', isActive: true, password: await bcrypt.hash(CURRENT, 4) });
      await expect(login(NEXT)).rejects.toThrow(INVALID_CREDENTIALS_MESSAGE);
    });

    it('only says "not active" to someone with the right password', async () => {
      findByGmail({ accountType: 'DEFAULT', isActive: false, password: await bcrypt.hash(CURRENT, 4) });
      await expect(login(NEXT)).rejects.toThrow(INVALID_CREDENTIALS_MESSAGE);
      await expect(login()).rejects.toThrow("Account isn't active yet.");
    });

    it('points Google accounts to Google and signs in a valid account', async () => {
      findByGmail({ accountType: 'GMAIL' });
      await expect(login()).rejects.toThrow(GOOGLE_ACCOUNT_MESSAGE);

      findByGmail({
        _id: 'u1',
        gmail: 'a@b.co',
        accountType: 'DEFAULT',
        isActive: true,
        password: await bcrypt.hash(CURRENT, 4),
      });
      await expect(login()).resolves.toEqual({ access_token: 'jwt' });
      expect(security.signedIn).toHaveBeenCalledTimes(1);
      expect(security.signedIn).toHaveBeenCalledWith('u1', 'password', undefined);
    });

    it('checks for a new device only after a successful sign-in', async () => {
      findByGmail(null);
      await expect(login()).rejects.toThrow();
      expect(security.signedIn).not.toHaveBeenCalled();
    });
  });

  describe('forgotPassword', () => {
    it('emails a token and stores only its hash', async () => {
      userModel.findOneAndUpdate.mockResolvedValue({ gmail: 'a@b.co', fullName: 'A' });

      await expect(service.forgotPassword({ gmail: 'a@b.co' })).resolves.toEqual({ sent: true });

      const [filter, update] = userModel.findOneAndUpdate.mock.calls[0];
      expect(filter).toMatchObject({ gmail: 'a@b.co', accountType: { $ne: 'GMAIL' }, isActive: true });
      const { token } = client.send.mock.calls[0][1];
      expect(client.send).toHaveBeenCalledWith(EMAIL_PATTERN.RESET_PASSWORD, expect.objectContaining({ to: 'a@b.co' }));
      expect(update.resetTokenHash).toBe(hashTokenHelper(token));
      expect(update.resetTokenHash).not.toBe(token);
    });

    it('answers the same and sends nothing for an unknown, Google or cooling-down account', async () => {
      userModel.findOneAndUpdate.mockResolvedValue(null);
      await expect(service.forgotPassword({ gmail: 'nobody@b.co' })).resolves.toEqual({ sent: true });
      expect(client.send).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('sets the password and clears the token in one update', async () => {
      userModel.findOneAndUpdate.mockResolvedValue({ _id: 'u1' });

      await expect(service.resetPassword({ token: 'abc', newPassword: NEXT })).resolves.toEqual({ reset: true });

      const [filter, update] = userModel.findOneAndUpdate.mock.calls[0];
      expect(filter.resetTokenHash).toBe(hashTokenHelper('abc'));
      expect(filter.resetTokenExpired.$gt).toBeInstanceOf(Date);
      expect(update).toMatchObject({ resetTokenHash: null, resetTokenExpired: null });
      expect(await bcrypt.compare(NEXT, update.password)).toBe(true);
      expect(security.passwordChanged).toHaveBeenCalledWith('u1');
      expect(accessTokens.revokeAll).toHaveBeenCalledWith('u1');
    });

    it('refuses an unknown, used or expired token', async () => {
      userModel.findOneAndUpdate.mockResolvedValue(null);
      await expect(service.resetPassword({ token: 'abc', newPassword: NEXT })).rejects.toThrow(
        INVALID_RESET_LINK_MESSAGE,
      );
      expect(accessTokens.revokeAll).not.toHaveBeenCalled();
    });
  });

  it('uses the same strength rule as the viewer', () => {
    expect(STRONG_PASSWORD_PATTERN.test(NEXT)).toBe(true);
    expect(STRONG_PASSWORD_PATTERN.test('password')).toBe(false);
    expect(STRONG_PASSWORD_PATTERN.test('Short1!')).toBe(false);
  });
});
