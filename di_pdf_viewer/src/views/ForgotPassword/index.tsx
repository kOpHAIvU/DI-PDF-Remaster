'use client';

import { Alert, AlertDescription, AlertTitle, Button } from '@vulh/dsys';
import Link from 'next/link';
import { FormEvent, useState } from 'react';

import { AuthAlert, AuthHeading, FormField } from '~/components/AuthForm';
import { EMAIL_INPUT_PROPS, RESEND_COOLDOWN_SECONDS, RESET_LINK_MINUTES } from '~/constants/auth';
import { ROUTES } from '~/constants/routes';
import { useCountdown } from '~/hooks/useCountdown';
import { useTranslation } from '~/hooks/useTranslation';
import { authService } from '~/services/authService';
import { unlockAt } from '~/utils/resendCooldown';
import { getEmailError } from '~/utils/validation';

/**
 * Asks for a reset link (screen 12 in the login-flow wireframe). The API answers the same whether or not the account
 * exists, so the page always says "check your inbox" and never reveals which emails are registered. The form stays
 * on screen; after a send the button counts down the server's 60 s cooldown.
 */
function ForgotPassword() {
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const secondsLeft = useCountdown(resendAt);
  const coolingDown = secondsLeft > 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim();
    const nextError = getEmailError(address);
    setError(nextError);
    if (nextError || coolingDown) return;

    setIsLoading(true);
    setFailed(false);
    try {
      await authService.forgotPassword(address);
      setSent(true);
      setResendAt(unlockAt(RESEND_COOLDOWN_SECONDS));
    } catch (err) {
      console.error('Forgot password error:', err);
      setFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void handleSubmit(e)} noValidate>
      <AuthHeading title={t('forgotPassword.title')} subtitle={t('forgotPassword.description')} />

      {sent && (
        <Alert variant="success" role="status">
          <AlertTitle className="line-clamp-none tracking-normal">{t('forgotPassword.sentTitle')}</AlertTitle>
          <AlertDescription>{t('forgotPassword.sentDescription', { minutes: RESET_LINK_MINUTES })}</AlertDescription>
        </Alert>
      )}
      {failed && <AuthAlert>{t('forgotPassword.failed')}</AuthAlert>}

      <FormField
        id="email"
        label={t('common.email')}
        autoComplete="email"
        {...EMAIL_INPUT_PROPS}
        placeholder={t('placeholder.email')}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={error && t(error)}
      />

      <Button type="submit" size="lg" className="tabular-nums max-lg:h-11" loading={isLoading} disabled={coolingDown}>
        {coolingDown ? t('forgotPassword.sendAgainIn', { seconds: secondsLeft }) : t('forgotPassword.submit')}
      </Button>
      <Button variant="link" size="sm" className="self-center" asChild>
        <Link href={ROUTES.AUTH.SIGN_IN}>{t('forgotPassword.backToSignIn')}</Link>
      </Button>
    </form>
  );
}

export default ForgotPassword;
