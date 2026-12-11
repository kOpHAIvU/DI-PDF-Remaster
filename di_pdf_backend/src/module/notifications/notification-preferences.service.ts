import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { readUnsubscribeToken, unsubscribeSecret } from '@/common/helpers/unsubscribe-token';

import { UpdateLocaleDto } from './dto/update-locale.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { DEFAULT_CHANNELS, INVALID_TIME_ZONE, INVALID_UNSUBSCRIBE_LINK, LOCKED_TYPES } from './notifications.constants';
import { PreferencesView, UnsubscribeResult } from './notifications.types';
import {
  ChannelSetting,
  EmailFrequency,
  NotificationPreference,
  NotificationPreferenceDocument,
} from './schemas/notification-preference.schema';
import { NotificationType } from './schemas/notification.schema';

const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

/** Each person's notification settings (R9), with the defaults filled in, and the signed unsubscribe link (R12). */
@Injectable()
export class NotificationPreferencesService {
  constructor(
    @InjectModel(NotificationPreference.name) private readonly preferenceModel: Model<NotificationPreference>,
    private readonly config: ConfigService,
  ) {}

  /** Reads (creating with defaults) the settings of one person. */
  async get(userId: string): Promise<NotificationPreferenceDocument> {
    return this.preferenceModel.findOneAndUpdate(
      { user: new Types.ObjectId(userId) },
      { $setOnInsert: { user: new Types.ObjectId(userId) } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  /** Settings of many people at once; people without a document get the defaults (nothing is created). */
  async getMany(userIds: string[]): Promise<Map<string, NotificationPreference>> {
    const rows = await this.preferenceModel
      .find({ user: { $in: userIds.map((id) => new Types.ObjectId(id)) } })
      .lean<NotificationPreference[]>();
    const found = new Map(rows.map((row) => [row.user.toString(), row]));
    return new Map(userIds.map((id) => [id, found.get(id) ?? this.defaults(id)]));
  }

  /** The switches of one type for this person: their choice, else the default; security is always on. */
  channel(preference: Pick<NotificationPreference, 'channels'>, type: NotificationType): ChannelSetting {
    if (LOCKED_TYPES.has(type)) return { inApp: true, email: true };
    return { ...DEFAULT_CHANNELS[type], ...(preference.channels?.[type] ?? {}) };
  }

  async view(userId: string): Promise<PreferencesView> {
    return this.toView(await this.get(userId));
  }

  async update(userId: string, dto: UpdatePreferencesDto): Promise<PreferencesView> {
    const preference = await this.get(userId);
    if (dto.channels) {
      const channels = { ...(preference.channels ?? {}) };
      for (const [type, setting] of Object.entries(dto.channels)) {
        // Unknown types are ignored, and security can't be turned off.
        if (!(type in DEFAULT_CHANNELS) || LOCKED_TYPES.has(type as NotificationType)) continue;
        channels[type] = { inApp: setting.inApp, email: setting.email };
      }
      preference.channels = channels;
      preference.markModified('channels');
    }
    if (dto.emailFrequency) preference.emailFrequency = dto.emailFrequency;
    if (dto.summaryHour !== undefined) preference.summaryHour = dto.summaryHour;
    if (dto.timeZone) {
      if (!isTimeZone(dto.timeZone)) throw new BadRequestException(INVALID_TIME_ZONE);
      preference.timeZone = dto.timeZone;
      preference.timeZoneChosen = true;
    }
    if (dto.skipEmailWhenOpen !== undefined) preference.skipEmailWhenOpen = dto.skipEmailWhenOpen;
    await preference.save();
    return this.toView(preference);
  }

  /** The viewer's language (and the browser's time zone, unless the person picked one). */
  async setLocale(userId: string, { language, timeZone }: UpdateLocaleDto) {
    const preference = await this.get(userId);
    preference.language = language;
    if (timeZone && !preference.timeZoneChosen && isTimeZone(timeZone)) preference.timeZone = timeZone;
    await preference.save();
    return { language: preference.language, timeZone: preference.timeZone };
  }

  async setMuted(userId: string, fileId: string, muted: boolean) {
    const file = new Types.ObjectId(fileId);
    await this.get(userId);
    await this.preferenceModel.updateOne(
      { user: new Types.ObjectId(userId) },
      muted ? { $addToSet: { mutedFiles: file } } : { $pull: { mutedFiles: file } },
    );
    return { fileId, muted };
  }

  /**
   * One-click unsubscribe from an email, without signing in: turns off that type's email, the summary (by switching
   * to urgent emails only), or every email that can be turned off.
   */
  async unsubscribe(token: string | undefined): Promise<UnsubscribeResult> {
    const parsed = token ? readUnsubscribeToken(token, unsubscribeSecret(this.config)) : null;
    if (!parsed || !Types.ObjectId.isValid(parsed.userId)) throw new BadRequestException(INVALID_UNSUBSCRIBE_LINK);
    const { userId, type } = parsed;
    const preference = await this.get(userId);

    if (type === 'summary') {
      preference.emailFrequency = EmailFrequency.URGENT_ONLY;
    } else if (type === 'all' || type in DEFAULT_CHANNELS) {
      const types = type === 'all' ? (Object.keys(DEFAULT_CHANNELS) as NotificationType[]) : [type as NotificationType];
      const channels = { ...(preference.channels ?? {}) };
      for (const each of types) {
        if (LOCKED_TYPES.has(each)) continue;
        channels[each] = { ...this.channel(preference, each), email: false };
      }
      preference.channels = channels;
      preference.markModified('channels');
    } else {
      throw new BadRequestException(INVALID_UNSUBSCRIBE_LINK);
    }
    await preference.save();
    return { type };
  }

  private defaults(userId: string): NotificationPreference {
    return {
      user: new Types.ObjectId(userId),
      channels: {},
      emailFrequency: EmailFrequency.INSTANT,
      summaryHour: 8,
      timeZone: 'UTC',
      timeZoneChosen: false,
      language: 'en',
      skipEmailWhenOpen: true,
      mutedFiles: [],
      lastSummaryAt: null,
    };
  }

  private toView(preference: NotificationPreference): PreferencesView {
    const channels = Object.fromEntries(
      (Object.keys(DEFAULT_CHANNELS) as NotificationType[]).map((type) => [type, this.channel(preference, type)]),
    ) as Record<NotificationType, ChannelSetting>;
    return {
      channels,
      locked: [...LOCKED_TYPES],
      emailFrequency: preference.emailFrequency,
      summaryHour: preference.summaryHour,
      timeZone: preference.timeZone,
      skipEmailWhenOpen: preference.skipEmailWhenOpen,
      mutedFiles: (preference.mutedFiles ?? []).map((id) => id.toString()),
      language: preference.language,
    };
  }
}
