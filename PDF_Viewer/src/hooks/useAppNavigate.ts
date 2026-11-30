import { useCallback } from 'react';
import { useNavigate, type NavigateOptions } from 'react-router-dom';

import { ROUTES } from '~/constants/routes';

export function useAppNavigate() {
  const navigate = useNavigate();

  const goHome = useCallback((options?: NavigateOptions) => navigate(ROUTES.HOME, options), [navigate]);
  const goSignIn = useCallback((options?: NavigateOptions) => navigate(ROUTES.AUTH.SIGN_IN, options), [navigate]);
  const goSignUp = useCallback((options?: NavigateOptions) => navigate(ROUTES.AUTH.SIGN_UP, options), [navigate]);
  const goActivate = useCallback((options?: NavigateOptions) => navigate(ROUTES.AUTH.ACTIVATE, options), [navigate]);
  const goToFile = useCallback(
    (id: string, options?: NavigateOptions) => navigate(ROUTES.FILE.detail(id), options),
    [navigate],
  );
  const goBack = useCallback(() => navigate(-1), [navigate]);

  return {
    navigate,
    goHome,
    goSignIn,
    goSignUp,
    goActivate,
    goToFile,
    goBack,
  };
}
