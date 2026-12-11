import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';

import { PdfCollabGateway } from '@/common/gateway/gateway.module';
import { EmailQueue } from '@/mail/email-queue.service';
import { EMAIL_PATTERN } from '@/mail/email.constants';

import { NotificationPreferencesService } from './notification-preferences.service';
import { NOTIFICATION_EVENTS, NOTIFICATIONS_PAGE_SIZE } from './notifications.constants';
import { NotificationsService } from './notifications.service';
import { FileOpen } from './schemas/file-open.schema';
import { NotificationPreference } from './schemas/notification-preference.schema';
import { Notification, NotificationType } from './schemas/notification.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { User } from '../user/schemas/user.schema';

const owner = new Types.ObjectId();
const friend = new Types.ObjectId();
const stranger = new Types.ObjectId();
const fileId = new Types.ObjectId();

/** `find(...).select(...).lean()` and `findById(...).select(...).lean()` chains resolving to `value`. */
const chain = (value: unknown) => ({ select: () => ({ lean: () => Promise.resolve(value) }) });

const file = (overrides: object = {}) => ({
  _id: fileId,
  ownerId: owner,
  isPublic: true,
  sharedWith: [{ userId: friend, access: 'Edit' }],
  sharedLink: [],
  fileName: 'Q3 report.pdf',
  trashedAt: null,
  ...overrides,
});

/** What `create` would return: the row with an id and timestamps. */
const saved = (rows: Record<string, unknown>[]) =>
  rows.map((row) => ({ _id: new Types.ObjectId(), readAt: null, createdAt: new Date(), ...row }));

describe('NotificationsService', () => {
  let service: NotificationsService;
  let notificationModel: Record<string, jest.Mock>;
  let userModel: Record<string, jest.Mock>;
  let pdfFileModel: Record<string, jest.Mock>;
  let preferenceModel: Record<string, jest.Mock>;
  let fileOpenModel: Record<string, jest.Mock>;
  let gateway: { emitToUser: jest.Mock; isViewingFile: jest.Mock };
  let emailQueue: { send: jest.Mock };

  /** Saved settings of the recipients (anyone left out has the defaults). */
  const preferencesOf = (rows: Record<string, unknown>[]) =>
    preferenceModel.find.mockReturnValue({ lean: () => Promise.resolve(rows) });

  beforeEach(async () => {
    notificationModel = {
      create: jest.fn((row: Record<string, unknown>) => Promise.resolve(saved([row])[0])),
      findOne: jest.fn().mockResolvedValue(null),
      countDocuments: jest.fn().mockResolvedValue(3),
      updateOne: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({}),
      find: jest.fn(),
      findOneAndUpdate: jest.fn(),
      deleteOne: jest.fn(),
    };
    userModel = {
      find: jest.fn(() =>
        chain([
          { _id: owner, fullName: 'Linh Tran', avatar: '' },
          { _id: friend, fullName: 'Vu Le', avatar: 'https://img.test/v.png' },
        ]),
      ),
      findById: jest.fn((id: Types.ObjectId) =>
        chain(
          id.toString() === friend.toString()
            ? { _id: friend, fullName: 'Vu Le', gmail: 'vu@test.co' }
            : { _id: owner, fullName: 'Linh Tran', gmail: 'linh@test.co' },
        ),
      ),
    };
    pdfFileModel = { findById: jest.fn(() => chain(file())) };
    preferenceModel = { find: jest.fn() };
    preferencesOf([]);
    fileOpenModel = { updateOne: jest.fn().mockResolvedValue({ upsertedCount: 1 }) };
    gateway = { emitToUser: jest.fn(), isViewingFile: jest.fn().mockResolvedValue(false) };
    emailQueue = { send: jest.fn() };

    const module = await Test.createTestingModule({
      providers: [
        NotificationsService,
        NotificationPreferencesService,
        { provide: getModelToken(Notification.name), useValue: notificationModel },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: getModelToken(PdfFile.name), useValue: pdfFileModel },
        { provide: getModelToken(NotificationPreference.name), useValue: preferenceModel },
        { provide: getModelToken(FileOpen.name), useValue: fileOpenModel },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: PdfCollabGateway, useValue: gateway },
        { provide: EmailQueue, useValue: emailQueue },
      ],
    }).compile();
    service = module.get(NotificationsService);
  });

  const share = (recipients = [friend]) =>
    service.notify({
      type: NotificationType.FILE_SHARED,
      actorId: owner,
      recipients,
      fileId,
      payload: { access: 'Edit' },
    });
  const activity = (actor = friend) =>
    service.notify({
      type: NotificationType.ANNOTATION_ACTIVITY,
      actorId: actor,
      recipients: [owner],
      fileId,
      payload: { count: 2 },
      group: true,
    });
  const createdRows = () => notificationModel.create.mock.calls.map(([row]) => row);

  describe('notify', () => {
    it('saves one notification per recipient, with the file name at the time', async () => {
      await share();
      expect(createdRows()).toEqual([
        {
          recipient: friend,
          type: NotificationType.FILE_SHARED,
          actors: [owner],
          fileId,
          payload: { access: 'Edit', fileName: 'Q3 report.pdf' },
          inApp: true,
        },
      ]);
    });

    it('never notifies the actor about their own action', async () => {
      await share([owner]);
      expect(notificationModel.create).not.toHaveBeenCalled();
    });

    it('leaves out people who can no longer open the file', async () => {
      await share([friend, stranger]);
      expect(createdRows().map((row) => row.recipient.toString())).toEqual([friend.toString()]);
    });

    it('still tells someone their access was removed, and emails it', async () => {
      pdfFileModel.findById.mockReturnValue(chain(file({ sharedWith: [] })));
      await service.notify({
        type: NotificationType.FILE_ACCESS_REMOVED,
        actorId: owner,
        recipients: [friend],
        fileId,
        payload: { previousAccess: 'Edit' },
      });
      expect(notificationModel.create).toHaveBeenCalled();
      expect(emailQueue.send).toHaveBeenCalledWith(
        EMAIL_PATTERN.NOTIFICATION,
        expect.objectContaining({ kind: 'accessRemoved', previousAccess: 'Edit' }),
      );
    });

    it('raises nothing about a file in Trash', async () => {
      pdfFileModel.findById.mockReturnValue(chain(file({ trashedAt: new Date() })));
      await share();
      expect(notificationModel.create).not.toHaveBeenCalled();
    });

    it("pushes the notification and the new unread count to the recipient's room", async () => {
      await share();
      expect(gateway.emitToUser).toHaveBeenCalledWith(
        friend.toString(),
        NOTIFICATION_EVENTS.NEW,
        expect.objectContaining({
          type: NotificationType.FILE_SHARED,
          read: false,
          actors: [{ id: owner.toString(), name: 'Linh Tran', avatar: null }],
          file: { id: fileId.toString(), name: 'Q3 report.pdf' },
        }),
      );
      expect(gateway.emitToUser).toHaveBeenCalledWith(friend.toString(), NOTIFICATION_EVENTS.COUNT, { count: 3 });
    });

    it('queues the share email with only what the template needs, and marks it emailed', async () => {
      await share();
      expect(emailQueue.send).toHaveBeenCalledWith(
        EMAIL_PATTERN.NOTIFICATION,
        expect.objectContaining({
          to: 'vu@test.co',
          language: 'en',
          recipientId: friend.toString(),
          recipientName: 'Vu Le',
          unsubscribeType: NotificationType.FILE_SHARED,
          kind: 'shared',
          actor: { id: owner.toString(), name: 'Linh Tran', avatarUrl: null },
          file: { id: fileId.toString(), name: 'Q3 report.pdf' },
          access: 'Edit',
        }),
      );
      expect(notificationModel.updateOne).toHaveBeenCalledWith(
        { _id: expect.any(Types.ObjectId) },
        { $set: { emailedAt: expect.any(Date) } },
      );
    });

    it('emails in the language the person uses', async () => {
      preferencesOf([{ user: friend, language: 'vi', channels: {}, emailFrequency: 'instant', mutedFiles: [] }]);
      await share();
      expect(emailQueue.send.mock.calls[0][1].language).toBe('vi');
    });

    it('keeps an in-app-off notification out of the app but still emails it', async () => {
      preferencesOf([
        {
          user: friend,
          language: 'en',
          channels: { [NotificationType.FILE_SHARED]: { inApp: false, email: true } },
          emailFrequency: 'instant',
          mutedFiles: [],
        },
      ]);
      await share();
      expect(createdRows()[0].inApp).toBe(false);
      expect(gateway.emitToUser).not.toHaveBeenCalledWith(
        friend.toString(),
        NOTIFICATION_EVENTS.NEW,
        expect.anything(),
      );
      expect(emailQueue.send).toHaveBeenCalled();
    });

    it('saves nothing when both switches are off', async () => {
      preferencesOf([
        {
          user: friend,
          channels: { [NotificationType.FILE_SHARED]: { inApp: false, email: false } },
          emailFrequency: 'instant',
          mutedFiles: [],
        },
      ]);
      await share();
      expect(notificationModel.create).not.toHaveBeenCalled();
    });

    it('always emails security notifications, even when turned off', async () => {
      preferencesOf([
        {
          user: friend,
          channels: { [NotificationType.SECURITY_SIGN_IN]: { inApp: false, email: false } },
          emailFrequency: 'urgent_only',
          mutedFiles: [],
          skipEmailWhenOpen: true,
        },
      ]);
      await service.notify({
        type: NotificationType.SECURITY_SIGN_IN,
        recipients: [friend],
        payload: { device: 'Chrome on Windows', method: 'password' },
      });
      expect(createdRows()[0]).toEqual(expect.objectContaining({ inApp: true, fileId: null }));
      expect(emailQueue.send).toHaveBeenCalledWith(
        EMAIL_PATTERN.NOTIFICATION,
        expect.objectContaining({ kind: 'signIn', unsubscribeType: null, device: 'Chrome on Windows' }),
      );
    });

    it('leaves activity out of the email with a daily summary, and sends nothing with "only urgent"', async () => {
      preferencesOf([{ user: owner, channels: {}, emailFrequency: 'daily', mutedFiles: [] }]);
      await activity();
      expect(notificationModel.create).toHaveBeenCalled();
      expect(emailQueue.send).not.toHaveBeenCalled();

      notificationModel.create.mockClear();
      preferencesOf([{ user: owner, channels: {}, emailFrequency: 'urgent_only', mutedFiles: [] }]);
      await activity();
      expect(notificationModel.create).toHaveBeenCalled();
      expect(emailQueue.send).not.toHaveBeenCalled();
    });

    it('says nothing about a muted file, except who can open it', async () => {
      preferencesOf([{ user: owner, channels: {}, emailFrequency: 'instant', mutedFiles: [fileId] }]);
      await activity();
      expect(notificationModel.create).not.toHaveBeenCalled();

      preferencesOf([{ user: friend, channels: {}, emailFrequency: 'instant', mutedFiles: [fileId] }]);
      await share();
      expect(notificationModel.create).toHaveBeenCalled();
    });

    it('adds activity to the unread notification from the last hour instead of raising another', async () => {
      const existing = {
        ...saved([{ recipient: owner, type: NotificationType.ANNOTATION_ACTIVITY, fileId }])[0],
        actors: [stranger],
        payload: { count: 3, fileName: 'Q3 report.pdf' },
        inApp: true,
        save: jest.fn().mockResolvedValue(undefined),
        markModified: jest.fn(),
      };
      notificationModel.findOne.mockResolvedValue(existing);
      await activity(friend);
      expect(notificationModel.create).not.toHaveBeenCalled();
      expect(existing.actors.map(String)).toEqual([friend.toString(), stranger.toString()]);
      expect(existing.payload.count).toBe(5);
      expect(gateway.emitToUser).toHaveBeenCalledWith(
        owner.toString(),
        NOTIFICATION_EVENTS.NEW,
        expect.objectContaining({ id: existing._id.toString() }),
      );
      expect(emailQueue.send).not.toHaveBeenCalled();
    });

    it("doesn't email about a file the person has open, unless they asked to", async () => {
      gateway.isViewingFile.mockResolvedValue(true);
      await share();
      expect(emailQueue.send).not.toHaveBeenCalled();

      preferencesOf([
        { user: friend, channels: {}, emailFrequency: 'instant', mutedFiles: [], skipEmailWhenOpen: false },
      ]);
      await share();
      expect(emailQueue.send).toHaveBeenCalled();
    });

    it('never throws into the feature that raised it', async () => {
      notificationModel.create.mockRejectedValue(new Error('mongo down'));
      await expect(share()).resolves.toBeUndefined();
    });
  });

  describe('recordOpen', () => {
    it('tells the owner the first time someone opens the file, only once', async () => {
      await service.recordOpen(file(), friend.toString());
      expect(createdRows()[0]).toEqual(
        expect.objectContaining({ type: NotificationType.FILE_FIRST_OPEN, recipient: owner, actors: [friend] }),
      );

      notificationModel.create.mockClear();
      fileOpenModel.updateOne.mockResolvedValue({ upsertedCount: 0 });
      await service.recordOpen(file(), friend.toString());
      expect(notificationModel.create).not.toHaveBeenCalled();
    });

    it('ignores the owner opening their own file', async () => {
      await service.recordOpen(file(), owner.toString());
      expect(fileOpenModel.updateOne).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    const rows = (count: number) =>
      saved(
        Array.from({ length: count }, () => ({
          recipient: friend,
          type: NotificationType.FILE_SHARED,
          actors: [owner],
          fileId,
          payload: { fileName: 'a.pdf' },
        })),
      );
    const findReturning = (value: unknown[]) => ({ sort: () => ({ limit: () => Promise.resolve(value) }) });

    it('returns a page of 20 and a cursor when there are more', async () => {
      const more = rows(NOTIFICATIONS_PAGE_SIZE + 1);
      notificationModel.find.mockReturnValue(findReturning(more));
      const page = await service.list(friend.toString(), {});
      expect(page.items).toHaveLength(NOTIFICATIONS_PAGE_SIZE);
      expect(page.nextCursor).toBe(more[NOTIFICATIONS_PAGE_SIZE - 1]._id.toString());
      expect(page.total).toBe(3);
    });

    it('filters by tab and file, and pages before the cursor', async () => {
      notificationModel.find.mockReturnValue(findReturning(rows(1)));
      const cursor = new Types.ObjectId().toString();
      const page = await service.list(friend.toString(), { filter: 'sharing', fileId: fileId.toString(), cursor });

      const match = notificationModel.find.mock.calls[0][0];
      expect(match.recipient).toEqual(friend);
      expect(match.inApp).toEqual({ $ne: false });
      expect(match.type.$in).toContain(NotificationType.FILE_SHARED);
      expect(match.fileId).toEqual(fileId);
      expect(match._id.$lt.toString()).toBe(cursor);
      expect(page.nextCursor).toBeNull();
    });

    it('shows a deleted actor without a name', async () => {
      userModel.find.mockReturnValue(chain([]));
      notificationModel.find.mockReturnValue(findReturning(rows(1)));
      const page = await service.list(friend.toString(), { filter: 'unread' });
      expect(page.items[0].actors).toEqual([{ id: owner.toString(), name: null, avatar: null }]);
      expect(notificationModel.find.mock.calls[0][0].readAt).toBeNull();
    });
  });

  describe('read state', () => {
    it("only changes the caller's own notification, and tells their other tabs", async () => {
      const id = new Types.ObjectId().toString();
      notificationModel.findOneAndUpdate.mockResolvedValue(
        saved([{ recipient: friend, type: NotificationType.FILE_SHARED, actors: [], fileId: null, payload: {} }])[0],
      );
      await service.setRead(friend.toString(), id, true);
      expect(notificationModel.findOneAndUpdate.mock.calls[0][0]).toEqual({
        _id: new Types.ObjectId(id),
        recipient: friend,
      });
      expect(gateway.emitToUser).toHaveBeenCalledWith(friend.toString(), NOTIFICATION_EVENTS.READ, {
        ids: [id],
        read: true,
      });
    });

    it("answers 404 for someone else's notification or a bad id", async () => {
      notificationModel.findOneAndUpdate.mockResolvedValue(null);
      await expect(service.setRead(friend.toString(), new Types.ObjectId().toString(), true)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.remove(friend.toString(), 'not-an-id')).rejects.toThrow(NotFoundException);
    });

    it('marks every unread one in the current filter as read', async () => {
      const ids = [new Types.ObjectId(), new Types.ObjectId()];
      notificationModel.find.mockReturnValue(chain(ids.map((_id) => ({ _id }))));
      await expect(service.readAll(friend.toString(), { filter: 'sharing' })).resolves.toEqual({ updated: 2 });
      expect(notificationModel.find.mock.calls[0][0]).toEqual(expect.objectContaining({ readAt: null }));
      expect(gateway.emitToUser).toHaveBeenCalledWith(friend.toString(), NOTIFICATION_EVENTS.READ, {
        ids: ids.map(String),
        read: true,
      });
    });
  });
});
