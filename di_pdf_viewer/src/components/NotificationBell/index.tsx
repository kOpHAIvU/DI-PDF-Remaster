'use client';

import { faBell } from '@fortawesome/free-solid-svg-icons';
import {
  Badge,
  Button,
  cn,
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@vulh/dsys';
import { useState } from 'react';

import { UNREAD_BADGE_MAX } from '~/constants/notifications';
import { useOptionalNotifications } from '~/contexts/NotificationsContext';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';

import { NotificationPanel } from './NotificationPanel';

/**
 * The header bell with the unread count (design spec, section 4). Opens a dropdown, or a drawer from the bottom on
 * phones. Renders nothing for signed-out visitors (no `NotificationsProvider`).
 */
export function NotificationBell() {
  const { t } = useTranslation();
  const notifications = useOptionalNotifications();
  const { isMobile } = useBreakpoint();
  const [open, setOpen] = useState(false);
  if (!notifications) return null;

  const { unreadCount, setPanelOpen } = notifications;
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    setPanelOpen(next);
  };
  const close = () => handleOpenChange(false);

  const trigger = (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn('relative shrink-0 max-md:size-11', open && 'bg-accent')}
      aria-label={t('notifications.bellLabel', { count: unreadCount })}
    >
      <Icon icon={faBell} />
      {unreadCount > 0 && (
        <Badge
          aria-hidden
          variant="destructive"
          className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full px-1 text-[10px] ring-2 ring-card"
        >
          {unreadCount > UNREAD_BADGE_MAX ? `${UNREAD_BADGE_MAX}+` : unreadCount}
        </Badge>
      )}
    </Button>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[85dvh]">
          <DrawerTitle className="sr-only">{t('notifications.title')}</DrawerTitle>
          <NotificationPanel onClose={close} touch />
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" className="w-[400px] max-w-[calc(100vw-24px)] p-0">
        <NotificationPanel onClose={close} />
      </PopoverContent>
    </Popover>
  );
}
