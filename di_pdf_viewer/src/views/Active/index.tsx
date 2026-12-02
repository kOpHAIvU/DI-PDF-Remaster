'use client';

import { Button, toast } from '@vulh/dsys';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { AuthMessage, BackToSignIn } from '~/components/AuthMessage';
import { Loading } from '~/components/Loading';
import { ResendActivation } from '~/components/ResendActivation';
import { ACTIVATION_EXPIRED_STATUS, ACTIVATION_LINK_MINUTES } from '~/constants/auth';
import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService } from '~/services/authService';
import { SUCCESS_MESSAGE } from '~/services/constants';
import { setToken } from '~/utils/authToken';
import { maskEmail } from '~/utils/email';

import { ACTIVATION_SESSION_MS, MESSAGE_ICONS } from './constants';
import { ActivationView, ExpiredLinkProps } from './types';

/** Expired link: resend the activation email, then count down before the next resend is allowed. */
function ExpiredLink({ codeId, gmail, onInvalid }: ExpiredLinkProps) {
  const { t } = useTranslation();

  const description = gmail
    ? t('activate.expiredDescription', { minutes: ACTIVATION_LINK_MINUTES, email: maskEmail(gmail) })
    : t('activate.expiredDescriptionNoEmail', { minutes: ACTIVATION_LINK_MINUTES });

  return (
    <AuthMessage icon={MESSAGE_ICONS.expired} title={t('activate.expiredTitle')} description={description}>
      <ResendActivation send={() => authService.resendActivation(codeId)} onRejected={onInvalid} />
      <BackToSignIn />
    </AuthMessage>
  );
}

/** Landing page for the email-verification link (`?codeId=`) and the Google OAuth redirect (`?token=`). */
function Active() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const codeId = searchParams.get('codeId');
  const { goHome } = useAppNavigate();
  const handled = useRef(false);
  // No token or code at all (C4): nothing to verify, so show the invalid-link screen instead of a spinner.
  const [view, setView] = useState<ActivationView>(() => {
    return token || codeId ? { status: 'verifying' } : { status: 'invalid' };
  });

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
          // Opened again after activating: the account is fine, so just go to the dashboard (no token, no toast).
          if ('alreadyActive' in res.data) {
            goHome({ replace: true });
            return;
          }
          setToken(res.data.access_token, expiresAt);
          toast.success(t('activate.success'));
          goHome({ replace: true });
        })
        .catch((error: unknown) => {
          if (error instanceof ApiError && error.status === ACTIVATION_EXPIRED_STATUS) {
            const gmail = (error.body as { gmail?: unknown } | undefined)?.gmail;
            setView({ status: 'expired', gmail: typeof gmail === 'string' ? gmail : undefined });
          } else if (error instanceof ApiError && error.status < 500) {
            setView({ status: 'invalid' });
          } else {
            console.error('Activation error:', error);
            setView({ status: 'failed' });
          }
        });
    }
  }, [codeId, token, goHome, t]);

  if (view.status === 'verifying') {
    return (
      <div className="flex justify-center">
        <Loading />
      </div>
    );
  }

  if (view.status === 'expired' && codeId) {
    return <ExpiredLink codeId={codeId} gmail={view.gmail} onInvalid={() => setView({ status: 'invalid' })} />;
  }

  if (view.status === 'failed') {
    return (
      <AuthMessage
        icon={MESSAGE_ICONS.failed}
        title={t('activate.failedTitle')}
        description={t('activate.failedDescription')}
      >
        <Button size="lg" className="max-lg:h-11" onClick={() => window.location.reload()}>
          {t('activate.tryAgain')}
        </Button>
        <BackToSignIn />
      </AuthMessage>
    );
  }

  return (
    <AuthMessage
      icon={MESSAGE_ICONS.invalid}
      title={t('activate.invalidTitle')}
      description={t('activate.invalidDescription')}
    >
      <Button size="lg" className="max-lg:h-11" asChild>
        <Link href={ROUTES.AUTH.SIGN_IN}>{t('activate.signIn')}</Link>
      </Button>
      <Button variant="link" size="sm" asChild>
        <Link href={ROUTES.AUTH.SIGN_UP}>{t('activate.createAccount')}</Link>
      </Button>
    </AuthMessage>
  );
}

export default Active;
