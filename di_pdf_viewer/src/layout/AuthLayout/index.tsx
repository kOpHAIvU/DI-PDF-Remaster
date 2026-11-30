'use client';

import { ReactNode, useEffect } from 'react';

import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';

/** Sign-in / sign-up shell: the form is centered on every screen size; signed-in users are sent home. */
function AuthLayout({ children }: { children: ReactNode }) {
  const { goHome } = useAppNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) goHome();
  }, [isAuthenticated, goHome]);

  return (
    // The app shell sets `overflow: hidden` on <body>, so this layer scrolls itself (tall forms on short screens).
    <div className="h-full overflow-y-auto bg-background">
      <main className="flex min-h-full items-center justify-center p-4 sm:p-6">{children}</main>
    </div>
  );
}

export default AuthLayout;
