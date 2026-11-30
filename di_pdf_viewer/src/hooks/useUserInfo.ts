import { useEffect, useState } from 'react';

import { UserSummary } from '~/services/types';
import { userService } from '~/services/userService';

/** User details by id, served from the shared request cache. */
export function useUserInfo(userId?: string) {
  const [user, setUser] = useState<UserSummary | null>(null);

  useEffect(() => {
    if (!userId) return undefined;

    let cancelled = false;
    userService
      .getUserInfo(userId)
      .then((data) => {
        if (!cancelled) setUser(data);
      })
      .catch((error: unknown) => console.error('Get user information error:', error));

    return () => {
      cancelled = true;
    };
  }, [userId]);

  return user;
}
