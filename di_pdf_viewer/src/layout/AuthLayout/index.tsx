'use client';

import { ReactNode, useEffect } from 'react';

import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';

import { BACKGROUND_URL } from './constants';

/** Sign-in / sign-up shell: the form is centered on every screen size; signed-in users are sent home. */
function AuthLayout({ children }: { children: ReactNode }) {
  const { goHome } = useAppNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) goHome();
  }, [isAuthenticated, goHome]);

  return (
    // The app shell sets `overflow: hidden` on <body>, so this layer scrolls itself (tall forms on short screens).
    <div className="relative h-full overflow-y-auto">
      {/* External URL: next/image would need a remotePatterns entry for little gain. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="fixed inset-0 size-full object-cover opacity-90" src={BACKGROUND_URL} alt="" />
      <main className="relative z-10 flex min-h-full items-center justify-center p-4 sm:p-6">{children}</main>
    </div>
  );
}

export default AuthLayout;
