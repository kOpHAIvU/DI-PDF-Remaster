import { cn, Item, ItemActions, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { formatDateTime, formatRelative } from '~/utils/date';

import { NotificationAvatar } from './NotificationAvatar';
import { NotificationText } from './NotificationText';
import { NotificationItemProps } from './types';

/**
 * One notification, shared by the dropdown, the phone drawer and the Notifications page: who did what to which file,
 * and when. The row is one button (its name starts with "Unread:" when unread); unread rows also get a tinted
 * background and a dot, so colour is never the only signal.
 */
export function NotificationItem({ notification, onOpen, actions, touch = false }: NotificationItemProps) {
  const { t, i18n } = useTranslation();
  const unread = !notification.read;

  return (
    <Item
      size="sm"
      className={cn(
        'flex-nowrap items-start gap-1 px-2 py-0 transition-colors hover:bg-muted',
        unread && 'bg-accent/55',
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(notification)}
        className={cn(
          'flex min-w-0 flex-1 items-start gap-3 rounded-md px-1 py-2.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
          touch ? 'min-h-11' : 'min-h-8',
        )}
      >
        {/* Spans only: a button may hold phrasing content, not the div/p of ItemMedia and ItemContent. */}
        <span className="flex shrink-0">
          <NotificationAvatar notification={notification} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {unread && <span className="sr-only">{t('notifications.unreadLabel')}</span>}
          <Text asChild size="sm" className="text-muted-foreground">
            <span>
              <NotificationText notification={notification} />
            </span>
          </Text>
          {notification.type === 'annotation.mention' && notification.payload.quote && (
            <Text asChild size="sm">
              <span className="mt-1 line-clamp-2 rounded-md bg-muted px-2.5 py-1.5 break-words">
                {notification.payload.quote}
              </span>
            </Text>
          )}
          <Text asChild size="xs" variant="muted">
            <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt, i18n.language)}>
              {formatRelative(notification.createdAt, i18n.language)}
            </time>
          </Text>
        </span>
        {unread && <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
      </button>
      {actions && <ItemActions className="self-center">{actions}</ItemActions>}
    </Item>
  );
}
