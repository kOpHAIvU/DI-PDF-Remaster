import type { AppNotification } from '~/services/types';

export interface NavigateOptions {
  /** Replace the current history entry instead of pushing a new one. */
  replace?: boolean;
}

/** One tab of notifications (`useNotificationList`). */
export interface NotificationListState {
  items: AppNotification[];
  /** Rows in this tab on the server, for "Showing n of total". */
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
