import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';

import { createUnsubscribeToken } from '@/common/helpers/unsubscribe-token';

import { NotificationPreferencesService } from './notification-preferences.service';
import { EmailFrequency, NotificationPreference } from './schemas/notification-preference.schema';
import { NotificationType } from './schemas/notification.schema';

const userId = new Types.ObjectId().toString();
const SECRET = 'test-secret';

describe('NotificationPreferencesService', () => {
  let service: NotificationPreferencesService;
  let doc: Record<string, unknown> & { save: jest.Mock; markModified: jest.Mock };
  let model: Record<string, jest.Mock>;

  beforeEach(async () => {
    doc = {
      user: new Types.ObjectId(userId),
      channels: {},
      emailFrequency: EmailFrequency.INSTANT,
      summaryHour: 8,
      timeZone: 'UTC',
      timeZoneChosen: false,
      language: 'en',
      skipEmailWhenOpen: true,
      mutedFiles: [],
      save: jest.fn().mockResolvedValue(undefined),
      markModified: jest.fn(),
    };
    model = { findOneAndUpdate: jest.fn().mockResolvedValue(doc), updateOne: jest.fn().mockResolvedValue({}) };
    const module = await Test.createTestingModule({
      providers: [
        NotificationPreferencesService,
        { provide: getModelToken(NotificationPreference.name), useValue: model },
        { provide: ConfigService, useValue: { get: (key: string) => (key === 'JWT_SECRET' ? SECRET : undefined) } },
      ],
    }).compile();
    service = module.get(NotificationPreferencesService);
  });

  it('fills in the defaults and locks security on', async () => {
    const view = await service.view(userId);
    expect(view.channels[NotificationType.FILE_SHARED]).toEqual({ inApp: true, email: true });
    expect(view.locked).toEqual(expect.arrayContaining([NotificationType.SECURITY_SIGN_IN]));
  });

  it('saves the switches, ignoring unknown types and security', async () => {
    const view = await service.update(userId, {
      channels: {
        [NotificationType.FILE_SHARED]: { inApp: true, email: false },
        [NotificationType.SECURITY_SIGN_IN]: { inApp: false, email: false },
        made_up: { inApp: false, email: false },
      },
      emailFrequency: EmailFrequency.DAILY,
      summaryHour: 18,
      timeZone: 'Asia/Ho_Chi_Minh',
    });
    expect(view.channels[NotificationType.FILE_SHARED].email).toBe(false);
    expect(view.channels[NotificationType.SECURITY_SIGN_IN]).toEqual({ inApp: true, email: true });
    expect(doc.channels).not.toHaveProperty('made_up');
    expect(view).toMatchObject({ emailFrequency: 'daily', summaryHour: 18, timeZone: 'Asia/Ho_Chi_Minh' });
    expect(doc.timeZoneChosen).toBe(true);
  });

  it('refuses an unknown time zone', async () => {
    await expect(service.update(userId, { timeZone: 'Mars/Base' })).rejects.toThrow(BadRequestException);
  });

  it("follows the browser's time zone until the person picks one", async () => {
    await service.setLocale(userId, { language: 'vi', timeZone: 'Asia/Bangkok' });
    expect(doc).toMatchObject({ language: 'vi', timeZone: 'Asia/Bangkok' });
    doc.timeZoneChosen = true;
    await service.setLocale(userId, { language: 'vi', timeZone: 'Europe/Paris' });
    expect(doc.timeZone).toBe('Asia/Bangkok');
  });

  it('mutes and unmutes a file', async () => {
    const fileId = new Types.ObjectId().toString();
    await service.setMuted(userId, fileId, true);
    expect(model.updateOne.mock.calls[0][1]).toEqual({ $addToSet: { mutedFiles: new Types.ObjectId(fileId) } });
    await service.setMuted(userId, fileId, false);
    expect(model.updateOne.mock.calls[1][1]).toEqual({ $pull: { mutedFiles: new Types.ObjectId(fileId) } });
  });

  describe('unsubscribe', () => {
    it("turns off one type's email", async () => {
      await service.unsubscribe(createUnsubscribeToken(userId, NotificationType.FILE_SHARED, SECRET));
      expect((doc.channels as Record<string, unknown>)[NotificationType.FILE_SHARED]).toEqual({
        inApp: true,
        email: false,
      });
    });

    it('switches the summary to urgent emails only', async () => {
      await service.unsubscribe(createUnsubscribeToken(userId, 'summary', SECRET));
      expect(doc.emailFrequency).toBe(EmailFrequency.URGENT_ONLY);
    });

    it('turns off every email except security', async () => {
      await service.unsubscribe(createUnsubscribeToken(userId, 'all', SECRET));
      const channels = doc.channels as Record<string, { email: boolean }>;
      expect(channels[NotificationType.ANNOTATION_MENTION].email).toBe(false);
      expect(channels).not.toHaveProperty(NotificationType.SECURITY_SIGN_IN);
    });

    it('refuses a missing, forged or unknown-type token', async () => {
      await expect(service.unsubscribe(undefined)).rejects.toThrow(BadRequestException);
      await expect(service.unsubscribe(createUnsubscribeToken(userId, 'all', 'other'))).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.unsubscribe(createUnsubscribeToken(userId, 'nope', SECRET))).rejects.toThrow(
        BadRequestException,
      );
      expect(doc.save).not.toHaveBeenCalled();
    });
  });
});
