import { useCallback, useEffect, useRef, useState } from 'react';

import { useNotifications } from '~/contexts/NotificationsContext';
import { notificationService } from '~/services/notificationService';
import type { AppNotification, NotificationFilter } from '~/services/types';
import { matchesNotificationFilter } from '~/utils/notifications';

import type { NotificationListState } from './types';

/**
 * One tab of notifications, newest first, 20 at a time. Stays live: new ones that match the tab are added on top and
 * read changes from other tabs are applied. In the Unread tab a row you read stays until the tab is reloaded, so the
 * list doesn't jump under the pointer. `enabled: false` (dropdown closed) doesn't load.
 */
export function useNotificationList(
  filter: NotificationFilter,
  fileId?: string,
  enabled = true,
): NotificationListState {
  // The unread count follows from the server's `notification:count` after each change.
  const { subscribe } = useNotifications();
  const [items, setItems] = useState<AppNotification[]>([]);
  // Read by the socket handler, which shouldn't resubscribe on every change.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [total, setTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<NotificationListState['status']>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // Drops answers to a filter that is no longer shown.
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    setStatus('loading');
    try {
      const page = await notificationService.list({ filter, fileId });
      if (id !== requestId.current) return;
      setItems(page.items);
      setTotal(page.total);
      setNextCursor(page.nextCursor);
      setStatus('ready');
      setLoaded(true);
    } catch {
      if (id === requestId.current) setStatus('error');
    }
  }, [filter, fileId]);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const page = await notificationService.list({ filter, fileId, cursor: nextCursor });
      if (id !== requestId.current) return;
      setItems((current) => [...current, ...page.items.filter((item) => !current.some((row) => row.id === item.id))]);
      setTotal(page.total);
      setNextCursor(page.nextCursor);
    } catch {
      // The button stays, so the person can try again.
    } finally {
      setLoadingMore(false);
    }
  }, [filter, fileId, nextCursor, loadingMore]);

  useEffect(
    () =>
      subscribe((event) => {
        if (event.kind === 'reconnected') {
          if (enabled && loaded) void reload();
          return;
        }
        if (event.kind === 'new') {
          // Live rows are added even when the first load failed, so the error state doesn't hide them.
          if (!matchesNotificationFilter(event.notification, filter, fileId)) return;
          // A known id is grouped activity that grew ("Linh and 2 others added 5 annotations"): it moves to the top.
          const known = itemsRef.current.some((row) => row.id === event.notification.id);
          setItems((current) => [event.notification, ...current.filter((row) => row.id !== event.notification.id)]);
          if (!known) setTotal((count) => count + 1);
          return;
        }
        const ids = new Set(event.ids);
        setItems((current) => current.map((row) => (ids.has(row.id) ? { ...row, read: event.read } : row)));
      }),
    [subscribe, filter, fileId, enabled, loaded, reload],
  );

  const setRead = useCallback(async (item: AppNotification, read: boolean) => {
    setItems((current) => current.map((row) => (row.id === item.id ? { ...row, read } : row)));
    try {
      await notificationService.setRead(item.id, read);
    } catch {
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, read: item.read } : row)));
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setItems((current) => current.map((row) => ({ ...row, read: true })));
    try {
      await notificationService.readAll({ filter, fileId });
    } catch {
      void reload();
    }
  }, [filter, fileId, reload]);

  const remove = useCallback(
    async (item: AppNotification) => {
      setItems((current) => current.filter((row) => row.id !== item.id));
      setTotal((count) => Math.max(0, count - 1));
      try {
        await notificationService.remove(item.id);
      } catch {
        void reload();
      }
    },
    [reload],
  );

  return {
    items,
    total,
    hasMore: !!nextCursor,
    status,
    loaded,
    loadingMore,
    reload,
    loadMore,
    setRead,
    markAllRead,
    remove,
  };
}
