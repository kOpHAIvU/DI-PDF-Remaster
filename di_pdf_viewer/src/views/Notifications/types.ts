import type { AppNotification } from '~/services/types';

export interface NotificationRowMenuProps {
  notification: AppNotification;
  /** Whether the row's file is muted (no mentions, activity or first opens about it). */
  muted: boolean;
  onSetRead: (notification: AppNotification, read: boolean) => void;
  onSetMuted: (fileId: string, muted: boolean) => void;
  onRemove: (notification: AppNotification) => void;
}
