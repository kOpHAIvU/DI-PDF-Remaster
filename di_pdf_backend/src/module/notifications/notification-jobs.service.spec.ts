import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';

import { EmailQueue } from '@/mail/email-queue.service';
import { EMAIL_PATTERN } from '@/mail/email.constants';

import { NotificationJobsService } from './notification-jobs.service';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationsService } from './notifications.service';
import { EmailFrequency, NotificationPreference } from './schemas/notification-preference.schema';
import { Notification, NotificationType } from './schemas/notification.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { User } from '../user/schemas/user.schema';

const user = new Types.ObjectId();
const actor = new Types.ObjectId();
const fileA = new Types.ObjectId();
const monday8am = new Date('2026-12-07T08:00:00Z');
const lean = (value: unknown) => ({ lean: () => Promise.resolve(value) });

describe('NotificationJobsService', () => {
  let jobs: NotificationJobsService;
  let notificationModel: Record<string, jest.Mock>;
  let preferenceModel: Record<string, jest.Mock>;
  let pdfFileModel: Record<string, jest.Mock>;
  let notifications: { notify: jest.Mock; actorViews: jest.Mock };
  let emailQueue: { send: jest.Mock };

  const on = { inApp: true, email: true };
  const preference = (overrides: object = {}) => ({
    user,
    // Activity and first-open emails are off by default; the summary only has something to send when they are on.
    channels: { [NotificationType.ANNOTATION_ACTIVITY]: on, [NotificationType.FILE_FIRST_OPEN]: on },
    emailFrequency: EmailFrequency.DAILY,
    summaryHour: 8,
    timeZone: 'UTC',
    language: 'en',
    lastSummaryAt: null,
    mutedFiles: [],
    ...overrides,
  });

  beforeEach(async () => {
    notificationModel = { find: jest.fn(), updateMany: jest.fn().mockResolvedValue({}) };
    preferenceModel = { find: jest.fn(), updateOne: jest.fn().mockResolvedValue({}) };
    pdfFileModel = { aggregate: jest.fn() };
    notifications = {
      notify: jest.fn().mockResolvedValue(undefined),
      actorViews: jest
        .fn()
        .mockResolvedValue(new Map([[actor.toString(), { id: actor.toString(), name: 'Linh Tran', avatar: null }]])),
    };
    emailQueue = { send: jest.fn() };
    const module = await Test.createTestingModule({
      providers: [
        NotificationJobsService,
        NotificationPreferencesService,
        { provide: getModelToken(Notification.name), useValue: notificationModel },
        { provide: getModelToken(NotificationPreference.name), useValue: preferenceModel },
        { provide: getModelToken(PdfFile.name), useValue: pdfFileModel },
        {
          provide: getModelToken(User.name),
          useValue: { findById: () => ({ select: () => lean({ gmail: 'vu@test.co', fullName: 'Vu Le' }) }) },
        },
        { provide: NotificationsService, useValue: notifications },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: EmailQueue, useValue: emailQueue },
      ],
    }).compile();
    jobs = module.get(NotificationJobsService);
  });

  const unread = (count: number) =>
    Array.from({ length: count }, () => ({
      _id: new Types.ObjectId(),
      type: NotificationType.ANNOTATION_ACTIVITY,
      actors: [actor],
      fileId: fileA,
      payload: { fileName: 'Q3 report.pdf', count: 2 },
    }));

  it('sends the daily summary at the chosen hour, grouped by file, and marks the rows emailed', async () => {
    preferenceModel.find.mockReturnValue(lean([preference()]));
    notificationModel.find.mockReturnValue({ sort: () => lean(unread(7)) });
    await jobs.sendSummaries(monday8am);

    const [pattern, job] = emailQueue.send.mock.calls[0];
    expect(pattern).toBe(EMAIL_PATTERN.SUMMARY);
    expect(job).toMatchObject({ to: 'vu@test.co', frequency: 'daily', moreFiles: 0 });
    expect(job.files).toHaveLength(1);
    expect(job.files[0]).toMatchObject({ fileId: fileA.toString(), more: 2 });
    expect(job.files[0].lines[0]).toMatchObject({ kind: 'activity', count: 2, actor: { name: 'Linh Tran' } });
    expect(notificationModel.updateMany).toHaveBeenCalledWith(
      { _id: { $in: expect.any(Array) } },
      { $set: { emailedAt: monday8am } },
    );
    expect(preferenceModel.updateOne).toHaveBeenCalledWith({ user }, { $set: { lastSummaryAt: monday8am } });
  });

  it('sends nothing at another hour or when there is nothing new', async () => {
    preferenceModel.find.mockReturnValue(lean([preference({ summaryHour: 9 })]));
    await jobs.sendSummaries(monday8am);
    expect(notificationModel.find).not.toHaveBeenCalled();

    preferenceModel.find.mockReturnValue(lean([preference()]));
    notificationModel.find.mockReturnValue({ sort: () => lean([]) });
    await jobs.sendSummaries(monday8am);
    expect(emailQueue.send).not.toHaveBeenCalled();
  });

  it('leaves out types whose email is off', async () => {
    const off = { inApp: true, email: false };
    preferenceModel.find.mockReturnValue(
      lean([
        preference({
          channels: { [NotificationType.ANNOTATION_ACTIVITY]: off, [NotificationType.FILE_FIRST_OPEN]: off },
        }),
      ]),
    );
    await jobs.sendSummaries(monday8am);
    expect(notificationModel.find).not.toHaveBeenCalled();
  });

  it('warns each owner once about the Trash files deleted in two days', async () => {
    pdfFileModel.aggregate.mockResolvedValue([{ _id: user, count: 2, names: ['a.pdf', 'b.pdf'] }]);
    await jobs.warnTrashExpiring(monday8am);
    const match = pdfFileModel.aggregate.mock.calls[0][0][0].$match.trashedAt;
    expect(match.$lt.toISOString()).toBe('2026-11-09T08:00:00.000Z');
    expect(match.$gte.toISOString()).toBe('2026-11-08T08:00:00.000Z');
    expect(notifications.notify).toHaveBeenCalledWith({
      type: NotificationType.TRASH_EXPIRING,
      recipients: [user],
      payload: { count: 2, days: 2, fileNames: ['a.pdf', 'b.pdf'], deleteOn: '2026-12-09T08:00:00.000Z' },
    });
  });
});
