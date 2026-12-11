import type { NotificationGroupKey } from '~/constants/notifications';

export const SKELETON_ROWS = 4;

export const GROUP_LABEL: Record<Exclude<NotificationGroupKey, 'date'>, string> = {
  today: 'notifications.groups.today',
  yesterday: 'notifications.groups.yesterday',
  thisWeek: 'notifications.groups.thisWeek',
  earlier: 'notifications.groups.earlier',
};
