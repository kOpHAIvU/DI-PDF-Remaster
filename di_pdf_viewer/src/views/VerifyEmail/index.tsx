'use client';

import { faEnvelope } from '@fortawesome/free-regular-svg-icons';
import { Button } from '@vulh/dsys';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { AuthMessage, BackToSignIn } from '~/components/AuthMessage';
import { Loading } from '~/components/Loading';
import { ResendActivation } from '~/components/ResendActivation';
import { ACTIVATION_LINK_MINUTES, RESEND_COOLDOWN_SECONDS } from '~/constants/auth';
import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { authService } from '~/services/authService';
import { maskEmail } from '~/utils/email';
import { PendingActivation, readPendingActivation, savePendingActivation } from '~/utils/pendingActivation';

/**
 * "Check your email" page after sign-up: the activation email went to the (masked) address, with a resend button
 * that starts in its cooldown because sign-up just sent the first email.
 */
function VerifyEmail() {
  const { t } = useTranslation();
  const { goSignUp } = useAppNavigate();
  // undefined until read on the client (session storage doesn't exist during prerender).
  const [pending, setPending] = useState<PendingActivation | null | undefined>(undefined);

  useEffect(() => {
    const stored = readPendingActivation();
    if (!stored) goSignUp({ replace: true });
    setPending(stored);
  }, [goSignUp]);

  if (!pending) {
    return (
      <div className="flex justify-center">
        <Loading />
      </div>
    );
  }

  const send = async () => {
    await authService.resendVerificationLink(pending.gmail);
    savePendingActivation({ gmail: pending.gmail, sentAt: Date.now() });
  };

  return (
    <AuthMessage
      icon={faEnvelope}
      title={t('verifyEmail.title')}
      description={t('verifyEmail.description', {
        email: maskEmail(pending.gmail),
        minutes: ACTIVATION_LINK_MINUTES,
      })}
    >
      <ResendActivation send={send} initialUnlockAt={pending.sentAt + RESEND_COOLDOWN_SECONDS * 1000} />
      <Button variant="link" size="sm" asChild>
        <Link href={ROUTES.AUTH.SIGN_UP}>{t('verifyEmail.wrongEmail')}</Link>
      </Button>
      <BackToSignIn />
    </AuthMessage>
  );
}

export default VerifyEmail;
