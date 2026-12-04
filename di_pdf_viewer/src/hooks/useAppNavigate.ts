'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { ROUTES } from '~/constants/routes';
import { NavigateOptions } from '~/hooks/types';

export function useAppNavigate() {
  const router = useRouter();

  const navigate = useCallback(
    (path: string, options?: NavigateOptions) => (options?.replace ? router.replace(path) : router.push(path)),
    [router],
  );

  const goHome = useCallback((options?: NavigateOptions) => navigate(ROUTES.HOME, options), [navigate]);
  const goSignIn = useCallback((options?: NavigateOptions) => navigate(ROUTES.AUTH.SIGN_IN, options), [navigate]);
  const goSignUp = useCallback((options?: NavigateOptions) => navigate(ROUTES.AUTH.SIGN_UP, options), [navigate]);
  const goActivate = useCallback((options?: NavigateOptions) => navigate(ROUTES.AUTH.ACTIVATE, options), [navigate]);
  const goVerifyEmail = useCallback(
    (options?: NavigateOptions) => navigate(ROUTES.AUTH.VERIFY_EMAIL, options),
    [navigate],
  );
  const goForgotPassword = useCallback(
    (options?: NavigateOptions) => navigate(ROUTES.AUTH.FORGOT_PASSWORD, options),
    [navigate],
  );
  const goToFile = useCallback(
    (id: string, options?: NavigateOptions) => navigate(ROUTES.FILE.detail(id), options),
    [navigate],
  );
  const goBack = useCallback(() => router.back(), [router]);

  return {
    navigate,
    goHome,
    goSignIn,
    goSignUp,
    goActivate,
    goVerifyEmail,
    goForgotPassword,
    goToFile,
    goBack,
  };
}
