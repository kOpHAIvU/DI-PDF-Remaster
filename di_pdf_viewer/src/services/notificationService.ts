import { apiRequest } from './apiClient';
import {
  AppNotification,
  FilePerson,
  NotificationFileOption,
  NotificationPage,
  NotificationPreferences,
  NotificationPreferencesUpdate,
  NotificationQuery,
} from './types';

/** The caller's notifications (docs/notifications-and-email.md, section 9). */
export const notificationService = {
  list: async (query: NotificationQuery) =>
    (await apiRequest<NotificationPage>('/notifications', { query: { ...query } })).data,

  unreadCount: async () => (await apiRequest<{ count: number }>('/notifications/unread-count')).data.count,

  /** Files the caller has notifications about, for the page's file filter. */
  files: async () => (await apiRequest<NotificationFileOption[]>('/notifications/files')).data,

  setRead: async (id: string, read: boolean) =>
    (await apiRequest<AppNotification>(`/notifications/${id}`, { method: 'PATCH', body: { read } })).data,

  /** Marks every unread one in this tab and file filter as read. */
  readAll: async (query: Pick<NotificationQuery, 'filter' | 'fileId'>) => {
    await apiRequest<unknown>('/notifications/read-all', { method: 'POST', body: query });
  },

  remove: async (id: string) => {
    await apiRequest<unknown>(`/notifications/${id}`, { method: 'DELETE' });
  },

  preferences: async () => (await apiRequest<NotificationPreferences>('/notifications/preferences')).data,

  updatePreferences: async (update: NotificationPreferencesUpdate) =>
    (await apiRequest<NotificationPreferences>('/notifications/preferences', { method: 'PUT', body: update })).data,

  /** The viewer's language and the browser's time zone, so emails use them. */
  setLocale: async (language: string, timeZone?: string) => {
    await apiRequest<unknown>('/notifications/locale', { method: 'PUT', body: { language, timeZone } });
  },

  setMuted: async (fileId: string, muted: boolean) => {
    await apiRequest<unknown>(`/notifications/files/${fileId}/mute`, { method: muted ? 'POST' : 'DELETE' });
  },

  /** From an email's unsubscribe link; works signed out. Returns what was turned off. */
  unsubscribe: async (token: string) =>
    (await apiRequest<{ type: string }>('/notifications/unsubscribe', { method: 'POST', body: { token } })).data,

  /** Who can open the file, for the @mention picker. */
  filePeople: async (fileId: string) => (await apiRequest<FilePerson[]>(`/pdf-files/${fileId}/people`)).data,
};
