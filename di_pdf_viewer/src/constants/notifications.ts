import type { NotificationFilter, NotificationType } from '~/services/types';

/** Types each tab shows; `null` means every type (mirrors `di_pdf_backend` `NOTIFICATION_FILTER_TYPES`). */
export const NOTIFICATION_FILTER_TYPES: Record<NotificationFilter, NotificationType[] | null> = {
  all: null,
  unread: null,
  mentions: ['annotation.mention'],
  sharing: ['file.shared', 'file.access_changed', 'file.access_removed'],
  activity: ['annotation.activity', 'file.first_open'],
};

/** Tabs of the dropdown and of the Notifications page (design spec, sections 4 and 6). */
export const DROPDOWN_TABS: NotificationFilter[] = ['all', 'unread', 'mentions'];
export const PAGE_TABS: NotificationFilter[] = ['all', 'unread', 'mentions', 'sharing', 'activity'];

/** Types a person can mute per file (the others are about access, Trash or the account). */
export const MUTABLE_TYPES: NotificationType[] = ['annotation.mention', 'annotation.activity', 'file.first_open'];

/** Translation key of each tab. */
export const NOTIFICATION_TAB_LABEL: Record<NotificationFilter, string> = {
  all: 'notifications.tabs.all',
  unread: 'notifications.tabs.unread',
  mentions: 'notifications.tabs.mentions',
  sharing: 'notifications.tabs.sharing',
  activity: 'notifications.tabs.activity',
};

/** Badge shows "9+" above this. */
export const UNREAD_BADGE_MAX = 9;

export const NOTIFICATION_TOAST_MS = 6000;

/** Day groups of the list, newest first. */
export type NotificationGroupKey = 'today' | 'yesterday' | 'thisWeek' | 'earlier' | 'date';

/** How a row's sentence is worded, per type (`<b>` marks the actor and file names). */
export const NOTIFICATION_TEXT_KEY: Record<NotificationType, string> = {
  'file.shared': 'notifications.types.shared',
  'file.access_changed': 'notifications.types.accessChanged',
  'file.access_removed': 'notifications.types.accessRemoved',
  'annotation.mention': 'notifications.types.mention',
  'annotation.activity': 'notifications.types.activity',
  'file.first_open': 'notifications.types.firstOpen',
  'trash.expiring': 'notifications.types.trashExpiring',
  'security.sign_in': 'notifications.types.signIn',
  // A translation key, not a secret: the rule only sees "password".
  // eslint-disable-next-line sonarjs/no-hardcoded-passwords
  'security.password_changed': 'notifications.types.passwordChanged',
};

/** Access levels as worded inside a sentence ("can edit"). */
export const NOTIFICATION_ACCESS_KEY: Record<string, string> = {
  Edit: 'notifications.access.edit',
  View: 'notifications.access.view',
};
