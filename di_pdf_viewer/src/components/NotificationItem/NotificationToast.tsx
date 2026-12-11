import { NotificationAvatar } from './NotificationAvatar';
import { NotificationText } from './NotificationText';
import { NotificationPartProps } from './types';

/** Body of the toast for a new notification: avatar and one line (the toast adds "View"). */
export function NotificationToast({ notification }: NotificationPartProps) {
  return (
    <span className="flex items-center gap-3">
      <NotificationAvatar notification={notification} className="size-8" />
      <span className="line-clamp-2 text-sm text-muted-foreground">
        <NotificationText notification={notification} />
      </span>
    </span>
  );
}
