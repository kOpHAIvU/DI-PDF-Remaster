import { ReactNode, useEffect } from 'react';

import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';

const BACKGROUND_URL =
  'https://plus.unsplash.com/premium_photo-1661955917112-32d44c5c0f78?q=80&w=1974&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D';

/** Sign-in / sign-up shell: the form is centered on every screen size; signed-in users are sent home. */
function AuthLayout({ children }: { children: ReactNode }) {
  const { goHome } = useAppNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) goHome();
  }, [isAuthenticated, goHome]);

  return (
    // The app shell sets `overflow: hidden` on #root, so this layer scrolls itself (tall forms on short screens).
    <div className="relative h-full overflow-y-auto">
      <img className="fixed inset-0 size-full object-cover opacity-90" src={BACKGROUND_URL} alt="" />
      <main className="relative z-10 flex min-h-full items-center justify-center p-4 sm:p-6">{children}</main>
    </div>
  );
}

export default AuthLayout;
