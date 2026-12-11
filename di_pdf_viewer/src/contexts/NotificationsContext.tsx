'use client';

import { toast } from '@vulh/dsys';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';

import { NotificationToast } from '~/components/NotificationItem/NotificationToast';
import { ENV } from '~/config/env';
import { NOTIFICATION_TOAST_MS } from '~/constants/notifications';
import { ROUTES } from '~/constants/routes';
import { useAuthToken } from '~/hooks/useAuthToken';
import { useTranslation } from '~/hooks/useTranslation';
import { NOTIFICATION_EVENTS } from '~/services/constants';
import { notificationService } from '~/services/notificationService';
import type { AppNotification, NotificationReadEvent } from '~/services/types';
import { notificationHref } from '~/utils/notifications';

import type { NotificationListener, NotificationsContextValue } from './types';

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/**
 * Notifications for a signed-in person: one socket on their own room (`user:<id>`), the unread count for the bell,
 * live events for the dropdown and the Notifications page, and a toast for a new one when the dropdown is closed and
 * it isn't about the file on screen.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const token = useAuthToken();
  const [unreadCount, setUnreadCount] = useState(0);
  const listeners = useRef(new Set<NotificationListener>());
  const panelOpen = useRef(false);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const emit: NotificationListener = useCallback((event) => {
    listeners.current.forEach((listener) => listener(event));
  }, []);

  const open = useCallback(
    (notification: AppNotification) => {
      if (!notification.read) {
        // Optimistic: the server confirms with `notification:read` and the new count.
        emit({ kind: 'read', ids: [notification.id], read: true });
        setUnreadCount((count) => Math.max(0, count - 1));
        notificationService.setRead(notification.id, true).catch(() => undefined);
      }
      router.push(notificationHref(notification));
    },
    [emit, router],
  );

  // Kept in a ref so the socket effect doesn't reconnect when the language or route changes.
  const showToast = useRef<(notification: AppNotification) => void>(() => undefined);
  showToast.current = (notification) => {
    if (panelOpen.current) return;
    if (notification.file && pathnameRef.current === ROUTES.FILE.detail(notification.file.id)) return;
    toast(<NotificationToast notification={notification} />, {
      duration: NOTIFICATION_TOAST_MS,
      action: { label: t('notifications.toast.view'), onClick: () => open(notification) },
    });
  };

  // Emails follow the language of the app, and the browser's time zone until one is picked in the settings.
  useEffect(() => {
    if (!token || !i18n.language) return;
    let timeZone: string | undefined;
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      timeZone = undefined;
    }
    notificationService.setLocale(i18n.language, timeZone).catch(() => undefined);
  }, [token, i18n.language]);

  useEffect(() => {
    if (!token) return undefined;
    const refreshCount = () =>
      notificationService
        .unreadCount()
        .then(setUnreadCount)
        .catch(() => undefined);

    const socket = io(ENV.SOCKET_URI, { auth: { token } });
    // On every (re)connect: events sent while disconnected are lost, so read the count and lists again.
    socket.on('connect', () => {
      void refreshCount();
      emit({ kind: 'reconnected' });
    });
    socket.on(NOTIFICATION_EVENTS.NEW, (notification: AppNotification) => {
      emit({ kind: 'new', notification });
      showToast.current(notification);
    });
    socket.on(NOTIFICATION_EVENTS.READ, (event: NotificationReadEvent) => emit({ kind: 'read', ...event }));
    socket.on(NOTIFICATION_EVENTS.COUNT, (event: { count?: number }) => {
      if (typeof event?.count === 'number') setUnreadCount(event.count);
    });
    return () => {
      socket.disconnect();
    };
  }, [token, emit]);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      unreadCount,
      subscribe: (listener) => {
        listeners.current.add(listener);
        return () => listeners.current.delete(listener);
      },
      setPanelOpen: (isOpen) => {
        panelOpen.current = isOpen;
      },
      open,
    }),
    [unreadCount, open],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error('useNotifications must be used inside NotificationsProvider');
  return value;
}

/** `null` outside the provider (signed out). */
export function useOptionalNotifications() {
  return useContext(NotificationsContext);
}
