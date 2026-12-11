import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

/** How often emails that can wait are sent (docs/notifications-and-email.md, section 7). */
export enum EmailFrequency {
  INSTANT = 'instant',
  DAILY = 'daily',
  WEEKLY = 'weekly',
  URGENT_ONLY = 'urgent_only',
}

export interface ChannelSetting {
  inApp: boolean;
  email: boolean;
}

/** Languages the emails are written in (the viewer's languages). */
export const EMAIL_LANGUAGES = ['en', 'vi'] as const;
export type EmailLanguage = (typeof EMAIL_LANGUAGES)[number];

/** One person's notification settings. Created with the defaults the first time it is read. */
@Schema({ timestamps: true })
export class NotificationPreference {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, unique: true })
  user: Types.ObjectId;

  /** Per type; a missing type uses its default (`DEFAULT_CHANNELS`). */
  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  channels: Record<string, ChannelSetting>;

  @Prop({ type: String, enum: Object.values(EmailFrequency), default: EmailFrequency.INSTANT })
  emailFrequency: EmailFrequency;

  /** Local hour (0–23) the daily or weekly summary is sent at. */
  @Prop({ type: Number, default: 8, min: 0, max: 23 })
  summaryHour: number;

  /** IANA time zone, from the browser until the person picks one. */
  @Prop({ type: String, default: 'UTC' })
  timeZone: string;

  /** The person chose the time zone in settings: the browser no longer overrides it. */
  @Prop({ type: Boolean, default: false })
  timeZoneChosen: boolean;

  /** Language of the emails: the language of their last session. */
  @Prop({ type: String, enum: EMAIL_LANGUAGES, default: 'en' })
  language: EmailLanguage;

  @Prop({ type: Boolean, default: true })
  skipEmailWhenOpen: boolean;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'PdfFile' }], default: [] })
  mutedFiles: Types.ObjectId[];

  /** When the last summary went out (or would have, had there been anything). */
  @Prop({ type: Date, default: null })
  lastSummaryAt: Date | null;
}

export type NotificationPreferenceDocument = HydratedDocument<NotificationPreference>;
export const NotificationPreferenceSchema = SchemaFactory.createForClass(NotificationPreference);
NotificationPreferenceSchema.index({ emailFrequency: 1 });
