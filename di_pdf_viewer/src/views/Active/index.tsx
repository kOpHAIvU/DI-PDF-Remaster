'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { Loading } from '~/components/Loading';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { authService } from '~/services/authService';
import { SUCCESS_MESSAGE } from '~/services/constants';
import { setToken } from '~/utils/authToken';

import { ACTIVATION_SESSION_MS } from './constants';

/** Landing page for the email-verification link (`?codeId=`) and the Google OAuth redirect (`?token=`). */
function Active() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const codeId = searchParams.get('codeId');
  const { goHome, goSignUp } = useAppNavigate();
  const handled = useRef(false);

  useEffect(() => {
    // Run once: the old effect had no dependency array and re-ran on every render.
    if (handled.current) return;
    handled.current = true;

    const expiresAt = new Date(Date.now() + ACTIVATION_SESSION_MS);

    if (token) {
      setToken(token, expiresAt);
      goHome();
      return;
    }

    if (codeId) {
      authService
        .verifyCode(codeId)
        .then((res) => {
          if (res.message !== SUCCESS_MESSAGE) throw new Error(res.message);
          setToken(res.data.access_token, expiresAt);
          goHome();
        })
        .catch(() => goSignUp());
    }
  }, [codeId, token, goHome, goSignUp]);

  return (
    <div className="flex h-screen items-center justify-center">
      <Loading />
    </div>
  );
}

export default Active;
