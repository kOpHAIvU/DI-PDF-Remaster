'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuthToken } from '~/hooks/useAuthToken';
import { ApiError } from '~/services/apiClient';
import { Profile } from '~/services/types';
import { userService } from '~/services/userService';
import { removeToken } from '~/utils/authToken';
import { clearCache } from '~/utils/requestCache';

interface AuthContextValue {
  token: string | undefined;
  profile: Profile | null;
  isAuthenticated: boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  token: undefined,
  profile: null,
  isAuthenticated: false,
  logout: () => undefined,
});

/**
 * Lives above the router so the profile is fetched once per session,
 * instead of every time a `DashBoardLayout` route mounts.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useAuthToken();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!token) {
      setProfile(null);
      return undefined;
    }

    let cancelled = false;
    userService
      .getProfile()
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((error: unknown) => {
        console.error('Load profile error:', error);
        // Server rejected the token (expired/invalid user): drop it, as before. Network errors keep it.
        if (error instanceof ApiError) removeToken();
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const logout = useCallback(() => {
    removeToken();
    clearCache();
  }, []);

  const value = useMemo(() => ({ token, profile, isAuthenticated: !!token, logout }), [token, profile, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
