import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';

import { PdfCollabGateway } from '@/common/gateway/gateway.module';
import { EmailQueue } from '@/mail/email-queue.service';
import { EMAIL_PATTERN } from '@/mail/email.constants';

import { toEmailJob } from './notification-email-job';
import { NotificationPreferencesService } from './notification-preferences.service';
import {
  ACTIVITY_GROUP_WINDOW_MS,
  ACTOR_SELECT,
  FILE_SELECT,
  LOCKED_TYPES,
  MAX_GROUP_ACTORS,
  MUTABLE_TYPES,
  NO_ACCESS_CHECK_TYPES,
  NOTIFICATION_EVENTS,
  NOTIFICATION_FILTER_TYPES,
  NOTIFICATION_NOT_FOUND,
  NOTIFICATIONS_PAGE_SIZE,
  RECIPIENT_SELECT,
  RIGHT_AWAY_TYPES,
} from './notifications.constants';
import {
  NotificationActorView,
  NotificationFileOption,
  NotificationPage,
  NotificationQuery,
  NotificationReadEvent,
  NotificationView,
  NotifyInput,
} from './notifications.types';
import { FileOpen } from './schemas/file-open.schema';
import { EmailFrequency, NotificationPreference } from './schemas/notification-preference.schema';
import {
  Notification,
  NotificationDocument,
  NotificationPayload,
  NotificationType,
} from './schemas/notification.schema';
import { resolveFileAccess, sameId } from '../pdf-files/file-access';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { User } from '../user/schemas/user.schema';

/**
 * In-app notifications and their emails (docs/notifications-and-email.md). `notify` is the only way a feature raises
 * one: it leaves out the actor, anyone who can no longer open the file and anyone who muted it, applies each person's
 * settings, groups annotation activity, saves one row per recipient, pushes it to their sockets (`user:<id>`) and
 * queues the emails that go out right away.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    @InjectModel(FileOpen.name) private readonly fileOpenModel: Model<FileOpen>,
    private readonly preferences: NotificationPreferencesService,
    private readonly gateway: PdfCollabGateway,
    private readonly emailQueue: EmailQueue,
  ) {}

  /** Never throws: a share or a save must not fail because a notification couldn't be sent. */
  async notify(input: NotifyInput): Promise<void> {
    try {
      await this.deliver(input);
    } catch (error) {
      this.logger.warn(`Could not notify ${input.type}: ${String(error)}`);
    }
  }

  /**
   * Someone other than the owner opened the file: the owner hears about it the first time only (R15). Never throws.
   */
  async recordOpen(file: Pick<PdfFile, 'ownerId'> & { _id: Types.ObjectId }, userId: string) {
    if (sameId(file.ownerId, userId) || !Types.ObjectId.isValid(userId)) return;
    try {
      const { upsertedCount } = await this.fileOpenModel.updateOne(
        { fileId: file._id, userId: new Types.ObjectId(userId) },
        { $setOnInsert: { fileId: file._id, userId: new Types.ObjectId(userId) } },
        { upsert: true },
      );
      if (!upsertedCount) return;
      await this.notify({
        type: NotificationType.FILE_FIRST_OPEN,
        actorId: userId,
        recipients: [file.ownerId],
        fileId: file._id,
      });
    } catch (error) {
      this.logger.warn(`Could not record a first open: ${String(error)}`);
    }
  }

  private async deliver({ type, actorId, recipients, fileId, payload = {}, group = false }: NotifyInput) {
    const actor = actorId?.toString();
    let ids = [...new Set(recipients.map((id) => id.toString()))].filter((id) => id !== actor);
    if (!ids.length) return;

    const file = fileId ? await this.pdfFileModel.findById(fileId).select(FILE_SELECT).lean() : null;
    if (fileId) {
      // Nothing new about a file that is gone or in Trash.
      if (!file || file.trashedAt) return;
      if (!NO_ACCESS_CHECK_TYPES.has(type)) ids = ids.filter((id) => resolveFileAccess(file, id).access);
      if (!ids.length) return;
    }
    const fullPayload: NotificationPayload = file ? { ...payload, fileName: file.fileName } : payload;
    const preferences = await this.preferences.getMany(ids);

    for (const recipient of ids) {
      const preference = preferences.get(recipient)!;
      if (file && MUTABLE_TYPES.has(type) && preference.mutedFiles?.some((id) => sameId(id, file._id))) continue;

      const channel = this.preferences.channel(preference, type);
      const emailNow = channel.email && this.emailsRightAway(type, preference);
      const inSummary =
        channel.email &&
        !RIGHT_AWAY_TYPES.has(type) &&
        [EmailFrequency.DAILY, EmailFrequency.WEEKLY].includes(preference.emailFrequency);
      if (!channel.inApp && !emailNow && !inSummary) continue;

      const grouped = group && file ? await this.addToGroup(recipient, type, file._id, actor, fullPayload) : null;
      if (grouped) {
        if (grouped.inApp) await this.push(grouped);
        continue;
      }

      const row = await this.notificationModel.create({
        recipient: new Types.ObjectId(recipient),
        type,
        actors: actor ? [new Types.ObjectId(actor)] : [],
        fileId: file ? file._id : null,
        payload: fullPayload,
        inApp: channel.inApp,
      });
      if (channel.inApp) await this.push(row);
      if (emailNow) await this.email(row, preference);
    }
  }

  /**
   * Whether this type is emailed when it happens: security always; "right away" types whenever their email is on;
   * the others only with "As it happens" (daily and weekly put them in the summary, "Only urgent" never sends them).
   */
  private emailsRightAway(type: NotificationType, preference: Pick<NotificationPreference, 'emailFrequency'>) {
    if (LOCKED_TYPES.has(type) || RIGHT_AWAY_TYPES.has(type)) return true;
    return preference.emailFrequency === EmailFrequency.INSTANT;
  }

  /** Adds to an unread notification about the same file from the last hour, or returns null when there is none. */
  private async addToGroup(
    recipient: string,
    type: NotificationType,
    fileId: Types.ObjectId,
    actor: string | undefined,
    payload: NotificationPayload,
  ) {
    const existing = await this.notificationModel.findOne({
      recipient: new Types.ObjectId(recipient),
      type,
      fileId,
      readAt: null,
      createdAt: { $gte: new Date(Date.now() - ACTIVITY_GROUP_WINDOW_MS) },
    });
    if (!existing) return null;

    const actors = actor
      ? [new Types.ObjectId(actor), ...existing.actors.filter((id) => !sameId(id, actor))].slice(0, MAX_GROUP_ACTORS)
      : existing.actors;
    existing.actors = actors;
    existing.payload = {
      ...existing.payload,
      fileName: payload.fileName ?? existing.payload.fileName,
      count: (existing.payload.count ?? 1) + (payload.count ?? 1),
    };
    existing.markModified('payload');
    await existing.save();
    return existing;
  }

  /** The new or updated row, then the unread count, to every socket of the recipient. */
  private async push(row: NotificationDocument) {
    const recipient = row.recipient.toString();
    const actors = await this.actorViews([row]);
    this.gateway.emitToUser(recipient, NOTIFICATION_EVENTS.NEW, this.toView(row, actors));
    await this.pushCount(recipient);
  }

  /**
   * Queues the email and marks the row emailed. Skipped when the person has that file open and asked not to be
   * emailed about it (never for security emails).
   */
  private async email(row: NotificationDocument, preference: NotificationPreference) {
    const recipient = row.recipient.toString();
    if (
      preference.skipEmailWhenOpen &&
      row.fileId &&
      !LOCKED_TYPES.has(row.type) &&
      (await this.gateway.isViewingFile(recipient, row.fileId.toString()))
    ) {
      return;
    }
    const user = await this.userModel.findById(row.recipient).select(RECIPIENT_SELECT).lean();
    if (!user?.gmail) return;

    const actors = await this.actorViews([row]);
    this.emailQueue.send(EMAIL_PATTERN.NOTIFICATION, toEmailJob(row, user, preference.language, actors));
    await this.notificationModel.updateOne({ _id: row._id }, { $set: { emailedAt: new Date() } });
  }

  async list(userId: string, query: NotificationQuery): Promise<NotificationPage> {
    const match = this.filterQuery(userId, query);
    const pageMatch = query.cursor ? { ...match, _id: { $lt: new Types.ObjectId(query.cursor) } } : match;

    const [rows, total] = await Promise.all([
      this.notificationModel
        .find(pageMatch)
        .sort({ _id: -1 })
        .limit(NOTIFICATIONS_PAGE_SIZE + 1),
      this.notificationModel.countDocuments(match),
    ]);
    const page = rows.slice(0, NOTIFICATIONS_PAGE_SIZE);
    const actors = await this.actorViews(page);

    return {
      items: page.map((row) => this.toView(row, actors)),
      nextCursor: rows.length > NOTIFICATIONS_PAGE_SIZE ? page[page.length - 1]._id.toString() : null,
      total,
    };
  }

  async unreadCount(userId: string) {
    return { count: await this.countUnread(userId) };
  }

  /** Files the caller has notifications about, for the page's file filter. */
  async files(userId: string): Promise<NotificationFileOption[]> {
    const rows = await this.notificationModel.aggregate<{ _id: Types.ObjectId; name: string | null }>([
      { $match: { recipient: new Types.ObjectId(userId), inApp: { $ne: false }, fileId: { $ne: null } } },
      { $sort: { _id: -1 } },
      { $group: { _id: '$fileId', name: { $first: '$payload.fileName' } } },
      { $sort: { name: 1 } },
    ]);
    return rows.map((row) => ({ id: row._id.toString(), name: row.name ?? '' }));
  }

  async setRead(userId: string, id: string, read: boolean) {
    const row = await this.notificationModel.findOneAndUpdate(
      { _id: this.objectId(id), recipient: new Types.ObjectId(userId) },
      { $set: { readAt: read ? new Date() : null } },
      { new: true },
    );
    if (!row) throw new NotFoundException(NOTIFICATION_NOT_FOUND);

    await this.pushRead(userId, { ids: [id], read });
    const actors = await this.actorViews([row]);
    return this.toView(row, actors);
  }

  /** Marks every unread notification in the current tab and file filter as read. */
  async readAll(userId: string, query: NotificationQuery) {
    const match = { ...this.filterQuery(userId, query), readAt: null };
    const ids = (await this.notificationModel.find(match).select('_id').lean()).map((row) => row._id);
    if (ids.length) {
      await this.notificationModel.updateMany({ _id: { $in: ids } }, { $set: { readAt: new Date() } });
      await this.pushRead(userId, { ids: ids.map((id) => id.toString()), read: true });
    }
    return { updated: ids.length };
  }

  async remove(userId: string, id: string) {
    const { deletedCount } = await this.notificationModel.deleteOne({
      _id: this.objectId(id),
      recipient: new Types.ObjectId(userId),
    });
    if (!deletedCount) throw new NotFoundException(NOTIFICATION_NOT_FOUND);
    await this.pushCount(userId);
    return { removed: true };
  }

  private filterQuery(userId: string, { filter = 'all', fileId }: NotificationQuery): FilterQuery<Notification> {
    // Rows kept only for the email summary (in-app switched off) never show in the app.
    const match: FilterQuery<Notification> = { recipient: new Types.ObjectId(userId), inApp: { $ne: false } };
    const types = NOTIFICATION_FILTER_TYPES[filter];
    if (types) match.type = { $in: types };
    if (filter === 'unread') match.readAt = null;
    if (fileId) match.fileId = new Types.ObjectId(fileId);
    return match;
  }

  private objectId(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException(NOTIFICATION_NOT_FOUND);
    return new Types.ObjectId(id);
  }

  private countUnread(userId: string) {
    return this.notificationModel.countDocuments({
      recipient: new Types.ObjectId(userId),
      inApp: { $ne: false },
      readAt: null,
    });
  }

  private async pushRead(userId: string, event: NotificationReadEvent) {
    this.gateway.emitToUser(userId, NOTIFICATION_EVENTS.READ, event);
    await this.pushCount(userId);
  }

  private async pushCount(userId: string) {
    this.gateway.emitToUser(userId, NOTIFICATION_EVENTS.COUNT, { count: await this.countUnread(userId) });
  }

  /** Names and avatars of every actor in `rows`, read now so a renamed actor shows their current name. */
  async actorViews(rows: Pick<Notification, 'actors'>[]) {
    const ids = [...new Set(rows.flatMap((row) => row.actors.map((id) => id.toString())))];
    const users = ids.length
      ? await this.userModel
          .find({ _id: { $in: ids } })
          .select(ACTOR_SELECT)
          .lean()
      : [];
    const found = new Map(users.map((user) => [user._id.toString(), user]));
    return new Map<string, NotificationActorView>(
      ids.map((id) => {
        const user = found.get(id);
        return [id, { id, name: user?.fullName ?? null, avatar: user?.avatar || null }];
      }),
    );
  }

  private toView(row: NotificationDocument, actors: Map<string, NotificationActorView>): NotificationView {
    return {
      id: row._id.toString(),
      type: row.type,
      actors: row.actors.map((id) => actors.get(id.toString()) ?? { id: id.toString(), name: null, avatar: null }),
      file: row.fileId ? { id: row.fileId.toString(), name: row.payload?.fileName ?? '' } : null,
      payload: row.payload ?? {},
      read: !!row.readAt,
      createdAt: (row.createdAt ?? new Date()).toISOString(),
      updatedAt: (row.updatedAt ?? row.createdAt ?? new Date()).toISOString(),
    };
  }
}
