import { NOTIFICATION_FILTER_TYPES, NotificationGroupKey } from '~/constants/notifications';
import { ROUTES } from '~/constants/routes';
import type { AppNotification, NotificationFilter } from '~/services/types';

const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Whether a notification belongs in a list with this tab and file filter (for rows that arrive over the socket). */
export function matchesNotificationFilter(item: AppNotification, filter: NotificationFilter, fileId?: string) {
  if (fileId && item.file?.id !== fileId) return false;
  if (filter === 'unread' && item.read) return false;
  const types = NOTIFICATION_FILTER_TYPES[filter];
  return !types || types.includes(item.type);
}

/** Where opening a notification goes (docs/notifications-and-email.md, section 7). */
export function notificationHref(item: AppNotification): string {
  if (item.type === 'trash.expiring') return ROUTES.TRASH;
  if (item.type.startsWith('security.')) return ROUTES.CHANGE_PASSWORD;
  if (!item.file) return ROUTES.NOTIFICATIONS;
  // Access removed still opens the file: the viewer then shows the no-permission screen, which explains it.
  if (item.type === 'annotation.mention' && item.payload.page)
    return ROUTES.FILE.atPage(item.file.id, item.payload.page);
  return ROUTES.FILE.detail(item.file.id);
}

export interface NotificationGroup {
  key: NotificationGroupKey;
  /** Day of the group, for `date` groups. */
  date?: Date;
  items: AppNotification[];
}

/**
 * Splits a newest-first list into day groups. `detailed` (the page): Today, Yesterday, Earlier this week, then one
 * group per date. Otherwise (the dropdown): Today and Earlier.
 */
export function groupNotifications(items: AppNotification[], detailed: boolean, now = new Date()): NotificationGroup[] {
  const today = startOfDay(now);
  const groups: NotificationGroup[] = [];

  for (const item of items) {
    const created = new Date(item.createdAt);
    const days = Math.round((today - startOfDay(created)) / DAY);
    let key: NotificationGroupKey;
    if (days <= 0) key = 'today';
    else if (!detailed) key = 'earlier';
    else if (days === 1) key = 'yesterday';
    else if (days < 7 && created.getDay() < now.getDay()) key = 'thisWeek';
    else key = 'date';

    const last = groups[groups.length - 1];
    const sameDate = key !== 'date' || (last?.date && startOfDay(last.date) === startOfDay(created));
    if (last && last.key === key && sameDate) last.items.push(item);
    else groups.push({ key, date: key === 'date' ? created : undefined, items: [item] });
  }
  return groups;
}

/** Initials for an avatar fallback: "Linh Tran" → "LT". */
export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
