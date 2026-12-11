import { faCheckDouble, faGear } from '@fortawesome/free-solid-svg-icons';
import { Badge, Button, cn, Heading, Icon, ScrollArea, Tabs, TabsList, TabsTrigger } from '@vulh/dsys';
import Link from 'next/link';
import { useState } from 'react';

import { NotificationList } from '~/components/NotificationList';
import { DROPDOWN_TABS, NOTIFICATION_TAB_LABEL, UNREAD_BADGE_MAX } from '~/constants/notifications';
import { ROUTES } from '~/constants/routes';
import { useNotifications } from '~/contexts/NotificationsContext';
import { useNotificationList } from '~/hooks/useNotificationList';
import { useTranslation } from '~/hooks/useTranslation';
import type { AppNotification, NotificationFilter } from '~/services/types';

import { NotificationPanelProps } from './types';

/**
 * Inside the bell's dropdown (and the phone drawer): title and Mark all as read, the tabs, the latest 20 grouped Today
 * / Earlier, Settings and "View all notifications" (design spec, sections 4, 5 and 8).
 */
export function NotificationPanel({ onClose, touch = false }: NotificationPanelProps) {
  const { t } = useTranslation();
  const { unreadCount, open } = useNotifications();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const list = useNotificationList(filter);
  const canMarkAll = unreadCount > 0 && list.status !== 'loading';

  const handleOpen = (notification: AppNotification) => {
    onClose();
    open(notification);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
        <Heading level={2} size="sm">
          {t('notifications.title')}
        </Heading>
        <Button
          variant="ghost"
          size="sm"
          className={cn(touch && 'h-11')}
          disabled={!canMarkAll}
          onClick={() => void list.markAllRead()}
        >
          <Icon icon={faCheckDouble} />
          {t('notifications.markAllRead')}
        </Button>
      </div>

      <Tabs value={filter} onValueChange={(value) => setFilter(value as NotificationFilter)} className="px-4 pb-2">
        <TabsList>
          {DROPDOWN_TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab} className="gap-1.5">
              {t(NOTIFICATION_TAB_LABEL[tab])}
              {tab === 'unread' && unreadCount > 0 && (
                <Badge className="h-4 min-w-4 px-1 text-[10px]">
                  {unreadCount > UNREAD_BADGE_MAX ? `${UNREAD_BADGE_MAX}+` : unreadCount}
                </Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <ScrollArea className={cn('min-h-0 border-t', touch ? 'flex-1' : 'max-h-[432px]')}>
        <NotificationList list={list} filter={filter} onOpen={handleOpen} touch={touch} />
      </ScrollArea>

      <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
        <Button
          asChild
          variant={touch ? 'outline' : 'ghost'}
          size="sm"
          className={cn(touch && 'h-11')}
          onClick={onClose}
        >
          <Link href={ROUTES.NOTIFICATION_SETTINGS}>
            <Icon icon={faGear} />
            {t('notificationSettings.short')}
          </Link>
        </Button>
        <Button
          asChild
          variant={touch ? 'default' : 'outline'}
          size="sm"
          className={cn(touch && 'h-11 flex-1')}
          onClick={onClose}
        >
          <Link href={ROUTES.NOTIFICATIONS}>{t('notifications.viewAll')}</Link>
        </Button>
      </div>
    </div>
  );
}
