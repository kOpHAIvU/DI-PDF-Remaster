import type { AppNotification } from '~/services/types';

export interface NavigateOptions {
  /** Replace the current history entry instead of pushing a new one. */
  replace?: boolean;
}

export interface NotificationListState {
  items: AppNotification[];
  total: number;
  hasMore: boolean;
  /** `loading` is the first load (or a reload after a filter change). */
  status: 'loading' | 'ready' | 'error';
  /** The first load finished once: the dropdown shows skeletons only before that. */
  loaded: boolean;
  loadingMore: boolean;
  reload: () => Promise<void>;
  loadMore: () => Promise<void>;
  setRead: (item: AppNotification, read: boolean) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (item: AppNotification) => Promise<void>;
}
