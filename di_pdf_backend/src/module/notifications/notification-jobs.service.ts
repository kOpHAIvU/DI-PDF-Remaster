import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';

import { EmailQueue } from '@/mail/email-queue.service';
import { EMAIL_PATTERN } from '@/mail/email.constants';
import { SummaryFile } from '@/mail/email.types';

import { NotificationPreferencesService } from './notification-preferences.service';
import {
  RECIPIENT_SELECT,
  SUMMARY_CRON,
  SUMMARY_FIRST_LOOKBACK_MS,
  SUMMARY_MAX_FILES,
  SUMMARY_MAX_LINES,
  SUMMARY_TYPES,
  TRASH_WARNING_CRON,
  TRASH_WARNING_DAYS,
  TRASH_WARNING_MAX_NAMES,
} from './notifications.constants';
import { NotificationsService } from './notifications.service';
import { TrashOwnerGroup } from './notifications.types';
import { EmailFrequency, NotificationPreference } from './schemas/notification-preference.schema';
import { Notification, NotificationType } from './schemas/notification.schema';
import { isSummaryDue } from './summary-schedule';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { DAY_MS, TRASH_RETENTION_DAYS } from '../trash/trash.constants';
import { User } from '../user/schemas/user.schema';

/** Scheduled notifications: the daily and weekly summary emails (R17) and the Trash warning (R13). */
@Injectable()
export class NotificationJobsService {
  private readonly logger = new Logger(NotificationJobsService.name);

  constructor(
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
    @InjectModel(NotificationPreference.name) private readonly preferenceModel: Model<NotificationPreference>,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly notifications: NotificationsService,
    private readonly preferences: NotificationPreferencesService,
    private readonly emailQueue: EmailQueue,
  ) {}

  /** Every hour: sends the summaries whose local hour it is. One person's failure doesn't stop the others. */
  @Cron(SUMMARY_CRON)
  async sendSummaries(now = new Date()) {
    const due = (
      await this.preferenceModel
        .find({ emailFrequency: { $in: [EmailFrequency.DAILY, EmailFrequency.WEEKLY] } })
        .lean<NotificationPreference[]>()
    ).filter((preference) => isSummaryDue(preference, now));

    for (const preference of due) {
      try {
        await this.summarize(preference, now);
      } catch (error) {
        this.logger.warn(`Summary for ${preference.user.toString()} failed: ${String(error)}`);
      }
    }
  }

  /**
   * Collects the unread notifications not emailed yet since the last summary, of the summary types whose email is on,
   * groups them by file and queues one email. Sends nothing when there is nothing; the next one starts from now.
   */
  async summarize(preference: NotificationPreference, now = new Date()) {
    const since = preference.lastSummaryAt ?? new Date(now.getTime() - SUMMARY_FIRST_LOOKBACK_MS);
    await this.preferenceModel.updateOne({ user: preference.user }, { $set: { lastSummaryAt: now } });

    const types = SUMMARY_TYPES.filter((type) => this.preferences.channel(preference, type).email);
    if (!types.length) return;
    const rows = await this.notificationModel
      .find({
        recipient: preference.user,
        type: { $in: types },
        emailedAt: null,
        readAt: null,
        createdAt: { $gte: since },
        fileId: { $ne: null },
      })
      .sort({ _id: -1 })
      .lean<(Notification & { _id: Types.ObjectId })[]>();
    if (!rows.length) return;

    const user = await this.userModel.findById(preference.user).select(RECIPIENT_SELECT).lean();
    if (!user?.gmail) return;

    const actors = await this.notifications.actorViews(rows);
    const byFile = new Map<string, SummaryFile>();
    for (const row of rows) {
      const key = row.fileId!.toString();
      const file = byFile.get(key) ?? { fileId: key, fileName: row.payload.fileName ?? '', lines: [], more: 0 };
      byFile.set(key, file);
      if (file.lines.length >= SUMMARY_MAX_LINES) {
        file.more++;
        continue;
      }
      const first = row.actors[0] ? actors.get(row.actors[0].toString()) : undefined;
      file.lines.push({
        kind: row.type === NotificationType.ANNOTATION_ACTIVITY ? 'activity' : 'firstOpen',
        actor: first?.name ? { id: first.id, name: first.name, avatarUrl: first.avatar } : null,
        count: row.payload.count ?? 1,
        others: Math.max(0, row.actors.length - 1),
      });
    }
    const files = [...byFile.values()];

    this.emailQueue.send(EMAIL_PATTERN.SUMMARY, {
      to: user.gmail,
      language: preference.language,
      recipientId: preference.user.toString(),
      recipientName: user.fullName || user.gmail,
      frequency: preference.emailFrequency === EmailFrequency.WEEKLY ? 'weekly' : 'daily',
      since: since.toISOString(),
      timeZone: preference.timeZone,
      files: files.slice(0, SUMMARY_MAX_FILES),
      moreFiles: Math.max(0, files.length - SUMMARY_MAX_FILES),
    });
    await this.notificationModel.updateMany({ _id: { $in: rows.map((row) => row._id) } }, { $set: { emailedAt: now } });
  }

  /**
   * Every day: one notification per owner whose Trash holds files the purge deletes in `TRASH_WARNING_DAYS` days
   * (trashed between 28 and 29 days ago, with the 30-day purge), with a few of their names.
   */
  @Cron(TRASH_WARNING_CRON)
  async warnTrashExpiring(now = new Date()) {
    const daysTrashed = TRASH_RETENTION_DAYS - TRASH_WARNING_DAYS;
    const newest = new Date(now.getTime() - daysTrashed * DAY_MS);
    const oldest = new Date(newest.getTime() - DAY_MS);
    const groups = await this.pdfFileModel.aggregate<TrashOwnerGroup>([
      { $match: { trashedAt: { $gte: oldest, $lt: newest } } },
      { $sort: { trashedAt: 1 } },
      { $group: { _id: '$ownerId', count: { $sum: 1 }, names: { $push: '$fileName' } } },
    ]);

    for (const group of groups) {
      await this.notifications.notify({
        type: NotificationType.TRASH_EXPIRING,
        recipients: [group._id],
        payload: {
          count: group.count,
          days: TRASH_WARNING_DAYS,
          fileNames: group.names.slice(0, TRASH_WARNING_MAX_NAMES),
          deleteOn: new Date(now.getTime() + TRASH_WARNING_DAYS * DAY_MS).toISOString(),
        },
      });
    }
  }
}
