import { NotificationFilter } from './notifications.types';
import { ChannelSetting } from './schemas/notification-preference.schema';
import { NotificationType } from './schemas/notification.schema';

export const NOTIFICATIONS_PAGE_SIZE = 20;

export const NOTIFICATION_FILTERS = ['all', 'unread', 'mentions', 'sharing', 'activity'] as const;

/** Types each tab shows; `null` means every type. */
export const NOTIFICATION_FILTER_TYPES: Record<NotificationFilter, NotificationType[] | null> = {
  all: null,
  unread: null,
  mentions: [NotificationType.ANNOTATION_MENTION],
  sharing: [NotificationType.FILE_SHARED, NotificationType.FILE_ACCESS_CHANGED, NotificationType.FILE_ACCESS_REMOVED],
  activity: [NotificationType.ANNOTATION_ACTIVITY, NotificationType.FILE_FIRST_OPEN],
};

/** Defaults for a new account (docs/notifications-and-email.md, section 6). */
export const DEFAULT_CHANNELS: Record<NotificationType, ChannelSetting> = {
  [NotificationType.FILE_SHARED]: { inApp: true, email: true },
  [NotificationType.FILE_ACCESS_CHANGED]: { inApp: true, email: true },
  [NotificationType.FILE_ACCESS_REMOVED]: { inApp: true, email: true },
  [NotificationType.ANNOTATION_MENTION]: { inApp: true, email: true },
  [NotificationType.ANNOTATION_ACTIVITY]: { inApp: true, email: false },
  [NotificationType.FILE_FIRST_OPEN]: { inApp: true, email: false },
  [NotificationType.TRASH_EXPIRING]: { inApp: true, email: true },
  [NotificationType.SECURITY_SIGN_IN]: { inApp: true, email: true },
  [NotificationType.SECURITY_PASSWORD_CHANGED]: { inApp: true, email: true },
};

/** Security notifications ignore every setting: always in the app and by email, and they can't be unsubscribed from. */
export const LOCKED_TYPES = new Set<NotificationType>([
  NotificationType.SECURITY_SIGN_IN,
  NotificationType.SECURITY_PASSWORD_CHANGED,
]);

/**
 * Emailed when they happen (if their email switch is on), whatever the frequency. The other types are "summary"
 * types: emailed right away only with "As it happens", in the summary with daily or weekly, never with "Only urgent".
 */
export const RIGHT_AWAY_TYPES = new Set<NotificationType>([
  NotificationType.FILE_SHARED,
  NotificationType.FILE_ACCESS_CHANGED,
  NotificationType.FILE_ACCESS_REMOVED,
  NotificationType.ANNOTATION_MENTION,
  NotificationType.TRASH_EXPIRING,
  NotificationType.SECURITY_SIGN_IN,
  NotificationType.SECURITY_PASSWORD_CHANGED,
]);

export const SUMMARY_TYPES = [NotificationType.ANNOTATION_ACTIVITY, NotificationType.FILE_FIRST_OPEN];

/** "Mute this file" silences activity on it; sharing changes still reach you, since they change what you can do. */
export const MUTABLE_TYPES = new Set<NotificationType>([
  NotificationType.ANNOTATION_MENTION,
  NotificationType.ANNOTATION_ACTIVITY,
  NotificationType.FILE_FIRST_OPEN,
]);

/** Raised about someone who no longer has the file, so the "can the recipient still open it" check is skipped. */
export const NO_ACCESS_CHECK_TYPES = new Set<NotificationType>([NotificationType.FILE_ACCESS_REMOVED]);

/** Annotation activity on one file within this window is one notification ("Linh and 2 others added 12…"). */
export const ACTIVITY_GROUP_WINDOW_MS = 60 * 60 * 1000;

/** At most this many actors are kept on a grouped notification (the count of others is still right). */
export const MAX_GROUP_ACTORS = 10;

/** Socket events sent to `user:<id>` (must match di_pdf_viewer `NOTIFICATION_EVENTS`). */
export const NOTIFICATION_EVENTS = {
  NEW: 'notification:new',
  READ: 'notification:read',
  COUNT: 'notification:count',
} as const;

export const NOTIFICATION_NOT_FOUND = 'Notification not found';
export const INVALID_UNSUBSCRIBE_LINK = 'Invalid unsubscribe link';
export const INVALID_TIME_ZONE = 'Invalid time zone';

export const FILE_SELECT = 'ownerId isPublic sharedWith sharedLink fileName trashedAt';
export const ACTOR_SELECT = 'fullName avatar';
export const RECIPIENT_SELECT = 'fullName gmail';

/** Every hour on the hour: send the summaries whose local hour it is. */
export const SUMMARY_CRON = '0 * * * *';

/** Weekly summaries go out on Mondays (`Intl` weekday). */
export const WEEKLY_SUMMARY_DAY = 'Mon';

/** A summary is never sent twice within this long (a slow run, or two servers). */
export const SUMMARY_MIN_GAP_MS = 50 * 60 * 1000;

/** The first summary looks back this far. */
export const SUMMARY_FIRST_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;

/** Files and lines per file in a summary email. */
export const SUMMARY_MAX_FILES = 10;
export const SUMMARY_MAX_LINES = 5;

/** Every day at 09:00 (server time): warn about Trash that the 03:00 purge deletes in `TRASH_WARNING_DAYS` days. */
export const TRASH_WARNING_CRON = '0 9 * * *';
export const TRASH_WARNING_DAYS = 2;
export const TRASH_WARNING_MAX_NAMES = 10;

/** A note quote in a mention notification is cut to this many characters. */
export const MENTION_QUOTE_LENGTH = 200;

/** Known devices kept per account for the "new sign-in" check. */
export const MAX_KNOWN_DEVICES = 20;

export const SIGN_IN_METHOD = { PASSWORD: 'password', GOOGLE: 'google' } as const;
