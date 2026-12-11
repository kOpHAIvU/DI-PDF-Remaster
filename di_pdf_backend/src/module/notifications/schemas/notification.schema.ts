import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

/** Every kind of notification (docs/notifications-and-email.md, section 6). Phase 1 raises the three `file.*` ones. */
export enum NotificationType {
  FILE_SHARED = 'file.shared',
  FILE_ACCESS_CHANGED = 'file.access_changed',
  FILE_ACCESS_REMOVED = 'file.access_removed',
  ANNOTATION_MENTION = 'annotation.mention',
  ANNOTATION_ACTIVITY = 'annotation.activity',
  FILE_FIRST_OPEN = 'file.first_open',
  TRASH_EXPIRING = 'trash.expiring',
  SECURITY_SIGN_IN = 'security.sign_in',
  SECURITY_PASSWORD_CHANGED = 'security.password_changed',
}

/** Type-specific facts. The server stores facts, never sentences: the client words them in the reader's language. */
export interface NotificationPayload {
  access?: string;
  previousAccess?: string;
  /** The file's name when this happened. */
  fileName?: string;
  page?: number;
  annotationId?: string;
  count?: number;
  /** Start of the mentioning note. */
  quote?: string;
  /** Trash expiring: days left and the names of a few of the files. */
  days?: number;
  fileNames?: string[];
  /** When the Trash files go (ISO date). */
  deleteOn?: string;
  /** Security: what signed in, how, and when. */
  device?: string;
  method?: string;
}

/** 90 days, like annotation history. */
export const NOTIFICATION_TTL_SECONDS = 90 * 24 * 60 * 60;

/** One notification for one person. */
@Schema({ timestamps: true })
export class Notification {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  recipient: Types.ObjectId;

  @Prop({ type: String, enum: Object.values(NotificationType), required: true })
  type: NotificationType;

  /** Who did it, most recent first. Empty for system notifications (Trash, security). */
  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'User' }], default: [] })
  actors: Types.ObjectId[];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'PdfFile', default: null })
  fileId: Types.ObjectId | null;

  @Prop({ type: Object, default: {} })
  payload: NotificationPayload;

  @Prop({ type: Date, default: null })
  readAt: Date | null;

  /** Shown in the app. `false` when the person turned the type off in the app but kept its email (summaries need the row). */
  @Prop({ type: Boolean, default: true })
  inApp: boolean;

  /** Set when an email or a summary included it. */
  @Prop({ type: Date, default: null })
  emailedAt: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type NotificationDocument = HydratedDocument<Notification>;

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ recipient: 1, _id: -1 });
NotificationSchema.index({ recipient: 1, readAt: 1 });
NotificationSchema.index({ recipient: 1, type: 1, fileId: 1, createdAt: -1 });
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NOTIFICATION_TTL_SECONDS });
