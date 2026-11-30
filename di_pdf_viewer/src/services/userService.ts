import { cachedRequest, invalidateCache, TTL } from '~/utils/requestCache';

import { apiRequest } from './apiClient';
import { Profile, UserSummary } from './types';

const CACHE_KEY = {
  PROFILE: 'user:profile',
  INFO: 'user:info:',
  SEARCH: 'user:search:',
} as const;

export const userService = {
  /** Cached: Header, Dashboard and Viewer all read the profile through `useAuth`. */
  getProfile: () =>
    cachedRequest(CACHE_KEY.PROFILE, async () => (await apiRequest<Profile>('/user/profile')).data, TTL.MEDIUM),

  /** Cached per user: the share dialog renders one row per shared user and re-opens often. */
  getUserInfo: (userId: string) =>
    cachedRequest(
      `${CACHE_KEY.INFO}${userId}`,
      async () => (await apiRequest<UserSummary>(`/user/user-information/${userId}`)).data,
      TTL.MEDIUM,
    ),

  /** Cached briefly so retyping the same query does not hit the API again. */
  searchUsers: (fileId: string, searchInput: string) =>
    cachedRequest(
      `${CACHE_KEY.SEARCH}${fileId}:${searchInput}`,
      async () =>
        (
          await apiRequest<{ user: UserSummary[] }>('/user/search-user', {
            method: 'POST',
            body: { fileId, searchInput },
          })
        ).data.user,
      TTL.SHORT,
    ),

  invalidateProfile: () => invalidateCache(CACHE_KEY.PROFILE),
};
