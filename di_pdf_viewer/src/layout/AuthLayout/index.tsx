'use client';

import { ReactNode, useEffect } from 'react';

import { BrandLink } from '~/components/AuthForm';
import AuthPreview from '~/components/AuthPreview';
import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';

/**
 * Sign-in / sign-up shell (docs/design/signin-redesign-spec.md): from `lg` a static product preview on the left
 * and the form column on the right. Below `md` the form fills the width and its footer is pinned to the bottom.
 * Signed-in users are sent home.
 */
function AuthLayout({ children }: { children: ReactNode }) {
  const { goHome } = useAppNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) goHome();
  }, [isAuthenticated, goHome]);

  return (
    // The app shell sets `overflow: hidden` on <body>, so this layer scrolls itself (tall forms on short screens).
    <div className="h-full overflow-y-auto bg-background">
      <div className="grid min-h-full lg:grid-cols-[1fr_440px] xl:grid-cols-[1fr_600px]">
        {/* Decorative and `inert`, so coming first in the DOM doesn't change the tab order. */}
        <AuthPreview className="hidden lg:flex" />
        <div className="flex min-w-0 flex-col p-6 md:px-12 md:py-8 lg:px-10 xl:px-16 xl:py-10">
          <BrandLink />
          <main className="flex flex-1 flex-col pt-8 md:flex-row md:items-center md:justify-center lg:justify-start">
            <div className="flex w-full flex-1 flex-col md:max-w-[400px] md:flex-none lg:max-w-[360px] xl:max-w-[400px]">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
