import { cachedRequest, invalidateCache, TTL } from '~/utils/requestCache';

import { apiRequest } from './apiClient';
import { USER_CACHE_KEY } from './constants';
import { Profile, StorageUsage, UserSummary } from './types';

export const userService = {
  /** Cached: Header, Dashboard and Viewer all read the profile through `useAuth`. */
  getProfile: () =>
    cachedRequest(USER_CACHE_KEY.PROFILE, async () => (await apiRequest<Profile>('/user/profile')).data, TTL.MEDIUM),

  /** Cached per user: the share dialog renders one row per shared user and re-opens often. */
  getUserInfo: (userId: string) =>
    cachedRequest(
      `${USER_CACHE_KEY.INFO}${userId}`,
      async () => (await apiRequest<UserSummary>(`/user/user-information/${userId}`)).data,
      TTL.MEDIUM,
    ),

  /** Cached briefly so retyping the same query does not hit the API again. */
  searchUsers: (fileId: string, searchInput: string) =>
    cachedRequest(
      `${USER_CACHE_KEY.SEARCH}${fileId}:${searchInput}`,
      async () =>
        (
          await apiRequest<{ user: UserSummary[] }>('/user/search-user', {
            method: 'POST',
            body: { fileId, searchInput },
          })
        ).data.user,
      TTL.SHORT,
    ),

  invalidateProfile: () => invalidateCache(USER_CACHE_KEY.PROFILE),

  /** Not cached: it changes with every upload. */
  getStorageUsage: async () => (await apiRequest<StorageUsage>('/user/storage')).data,
};
