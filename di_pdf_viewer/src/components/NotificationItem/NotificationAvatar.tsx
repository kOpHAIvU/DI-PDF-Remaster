import { faShieldHalved, faTrash } from '@fortawesome/free-solid-svg-icons';
import { Avatar, AvatarFallback, AvatarImage, cn, Icon } from '@vulh/dsys';

import { initialsOf } from '~/utils/notifications';

import { NotificationPartProps } from './types';

/** The first actor's photo or initials; Trash and security notifications get an icon tile instead. */
export function NotificationAvatar({ notification, className }: NotificationPartProps & { className?: string }) {
  if (notification.type === 'trash.expiring' || notification.type.startsWith('security.')) {
    const isTrash = notification.type === 'trash.expiring';
    return (
      <span
        aria-hidden
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full',
          isTrash ? 'bg-warning text-warning-foreground' : 'bg-info text-info-foreground',
          className,
        )}
      >
        <Icon icon={isTrash ? faTrash : faShieldHalved} />
      </span>
    );
  }

  const actor = notification.actors[0];
  return (
    <Avatar className={cn('size-9 shrink-0', className)} aria-hidden>
      {actor?.avatar && <AvatarImage src={actor.avatar} alt="" />}
      <AvatarFallback>{initialsOf(actor?.name ?? '')}</AvatarFallback>
    </Avatar>
  );
}
