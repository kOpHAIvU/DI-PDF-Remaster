import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { NotificationListener } from '~/contexts/types';
import { useNotificationList } from '~/hooks/useNotificationList';
import { notificationService } from '~/services/notificationService';
import type { AppNotification } from '~/services/types';

const listeners = new Set<NotificationListener>();

vi.mock('~/contexts/NotificationsContext', () => ({
  useNotifications: () => ({
    subscribe: (listener: NotificationListener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  }),
}));
vi.mock('~/services/notificationService', () => ({
  notificationService: { list: vi.fn(), setRead: vi.fn(), readAll: vi.fn(), remove: vi.fn() },
}));

const make = (id: string, overrides: Partial<AppNotification> = {}): AppNotification => ({
  id,
  type: 'file.shared',
  actors: [],
  file: { id: 'f1', name: 'a.pdf' },
  payload: {},
  read: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

const emit = (event: Parameters<NotificationListener>[0]) =>
  act(() => listeners.forEach((listener) => listener(event)));

describe('useNotificationList', () => {
  beforeEach(() => {
    listeners.clear();
    vi.mocked(notificationService.list)
      .mockReset()
      .mockResolvedValue({ items: [make('a')], nextCursor: 'a', total: 2 });
  });

  it('loads the first page and the next one from the cursor', async () => {
    const { result } = renderHook(() => useNotificationList('all'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.items.map((item) => item.id)).toEqual(['a']);
    expect(result.current.hasMore).toBe(true);

    vi.mocked(notificationService.list).mockResolvedValue({ items: [make('b')], nextCursor: null, total: 2 });
    await act(() => result.current.loadMore());
    expect(notificationService.list).toHaveBeenLastCalledWith({ filter: 'all', fileId: undefined, cursor: 'a' });
    expect(result.current.items.map((item) => item.id)).toEqual(['a', 'b']);
    expect(result.current.hasMore).toBe(false);
  });

  it('adds a new notification on top only when it belongs in the tab', async () => {
    const { result } = renderHook(() => useNotificationList('sharing'));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    emit({ kind: 'new', notification: make('m', { type: 'annotation.mention' }) });
    emit({ kind: 'new', notification: make('n') });
    expect(result.current.items.map((item) => item.id)).toEqual(['n', 'a']);
    expect(result.current.total).toBe(3);
  });

  it('moves grouped activity that grew to the top without counting it twice', async () => {
    vi.mocked(notificationService.list).mockResolvedValue({
      items: [make('x'), make('g', { type: 'annotation.activity', payload: { count: 1 } })],
      nextCursor: null,
      total: 2,
    });
    const { result } = renderHook(() => useNotificationList('all'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    emit({ kind: 'new', notification: make('g', { type: 'annotation.activity', payload: { count: 4 } }) });
    expect(result.current.items.map((item) => item.id)).toEqual(['g', 'x']);
    expect(result.current.items[0].payload.count).toBe(4);
    expect(result.current.total).toBe(2);
  });

  it('applies read changes from other tabs', async () => {
    const { result } = renderHook(() => useNotificationList('all'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    emit({ kind: 'read', ids: ['a'], read: true });
    expect(result.current.items[0].read).toBe(true);
  });

  it('reloads after the socket reconnects', async () => {
    const { result } = renderHook(() => useNotificationList('all'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    emit({ kind: 'reconnected' });
    await waitFor(() => expect(notificationService.list).toHaveBeenCalledTimes(2));
  });

  it('shows the error state, and does not load while disabled', async () => {
    vi.mocked(notificationService.list).mockRejectedValue(new Error('offline'));
    const { result, rerender } = renderHook(({ enabled }) => useNotificationList('all', undefined, enabled), {
      initialProps: { enabled: false },
    });
    expect(notificationService.list).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.status).toBe('error'));
  });
});
