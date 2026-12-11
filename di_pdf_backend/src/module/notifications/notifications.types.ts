import { Types } from 'mongoose';

import { NOTIFICATION_FILTERS, SIGN_IN_METHOD } from './notifications.constants';
import { ChannelSetting, EmailFrequency, EmailLanguage } from './schemas/notification-preference.schema';
import { NotificationPayload, NotificationType } from './schemas/notification.schema';

export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

type Id = Types.ObjectId | string;

/** What a feature hands to `NotificationsService.notify`. */
export interface NotifyInput {
  type: NotificationType;
  /** Who did it; never notified about their own action. Omit for system notifications. */
  actorId?: Id | null;
  recipients: Id[];
  fileId?: Id | null;
  payload?: NotificationPayload;
  /**
   * Annotation activity: add to the recipient's unread notification about the same file from the last hour
   * (`payload.count` is added, the actor goes first) instead of raising another one.
   */
  group?: boolean;
}

export interface NotificationActorView {
  id: string;
  /** `null` when the account was deleted: the client shows "A former user". */
  name: string | null;
  avatar: string | null;
}

/** One notification as the API and the socket send it. */
export interface NotificationView {
  id: string;
  type: NotificationType;
  actors: NotificationActorView[];
  file: { id: string; name: string } | null;
  payload: NotificationPayload;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPage {
  items: NotificationView[];
  /** Pass back as `cursor` for the next page; `null` on the last one. */
  nextCursor: string | null;
  total: number;
}

export interface NotificationQuery {
  filter?: NotificationFilter;
  fileId?: string;
  cursor?: string;
}

export interface NotificationFileOption {
  id: string;
  name: string;
}

/** `notification:read` socket payload: which rows changed, so other tabs stay in step. */
export interface NotificationReadEvent {
  ids: string[];
  read: boolean;
}

/** `GET /notifications/preferences`: every type with its switches, defaults filled in. */
export interface PreferencesView {
  channels: Record<NotificationType, ChannelSetting>;
  /** Types that can't be turned off (security). */
  locked: NotificationType[];
  emailFrequency: EmailFrequency;
  summaryHour: number;
  timeZone: string;
  skipEmailWhenOpen: boolean;
  mutedFiles: string[];
  language: EmailLanguage;
}

export interface UnsubscribeResult {
  /** A notification type, `summary` or `all`. */
  type: string;
}

/** Someone who can open a file, as the mention picker and the mention check see them. */
export interface FilePerson {
  id: string;
  fullName: string;
  avatar: string | null;
}

/** Files of one owner that the purge deletes soon (`warnTrashExpiring`). */
export interface TrashOwnerGroup {
  _id: Types.ObjectId;
  count: number;
  names: string[];
}

export type SignInMethod = (typeof SIGN_IN_METHOD)[keyof typeof SIGN_IN_METHOD];
