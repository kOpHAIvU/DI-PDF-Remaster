import { useSyncExternalStore } from 'react';

import { getToken, subscribeToken } from '~/utils/authToken';

/** The cookie is read in the browser only; server rendering always sees a signed-out user. */
const getServerToken = (): string | undefined => undefined;

/** Current auth token; re-renders on login/logout. */
export const useAuthToken = () => useSyncExternalStore(subscribeToken, getToken, getServerToken);
