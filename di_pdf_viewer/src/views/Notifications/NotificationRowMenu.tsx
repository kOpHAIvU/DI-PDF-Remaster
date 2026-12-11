import {
  faBell,
  faBellSlash,
  faEllipsis,
  faEnvelope,
  faEnvelopeOpen,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
} from '@vulh/dsys';

import { MUTABLE_TYPES } from '~/constants/notifications';
import { useTranslation } from '~/hooks/useTranslation';

import { NotificationRowMenuProps } from './types';

/**
 * "⋯" on a row of the Notifications page: Mark as read or unread, Mute or Unmute this file (rows about mentions,
 * activity and first opens), Remove notification.
 */
export function NotificationRowMenu({
  notification,
  muted,
  onSetRead,
  onSetMuted,
  onRemove,
}: NotificationRowMenuProps) {
  const { t } = useTranslation();
  const file = notification.file;
  const canMute = !!file && MUTABLE_TYPES.includes(notification.type);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t('notifications.menu.label')}>
          <Icon icon={faEllipsis} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onSetRead(notification, !notification.read)}>
          <Icon icon={notification.read ? faEnvelope : faEnvelopeOpen} />
          {t(notification.read ? 'notifications.menu.markUnread' : 'notifications.menu.markRead')}
        </DropdownMenuItem>
        {canMute && (
          <DropdownMenuItem onSelect={() => onSetMuted(file.id, !muted)}>
            <Icon icon={muted ? faBell : faBellSlash} />
            {t(muted ? 'notifications.menu.unmute' : 'notifications.menu.mute')}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onRemove(notification)}>
          <Icon icon={faTrashCan} />
          {t('notifications.menu.remove')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
