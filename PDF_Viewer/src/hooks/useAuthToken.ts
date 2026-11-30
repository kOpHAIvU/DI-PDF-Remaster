import { useSyncExternalStore } from 'react';

import { getToken, subscribeToken } from '~/utils/authToken';

/** Current auth token; re-renders on login/logout. */
export const useAuthToken = () => useSyncExternalStore(subscribeToken, getToken);
