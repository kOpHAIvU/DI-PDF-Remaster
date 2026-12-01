'use client';

import { Button, Card, Heading, Text, toast } from '@vulh/dsys';
import { FormEvent, useState } from 'react';

import { FormField, LoadingOverlay } from '~/components/AuthForm';
import { RESEND_COOLDOWN_SECONDS } from '~/constants/auth';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useCountdown } from '~/hooks/useCountdown';
import { useTranslation } from '~/hooks/useTranslation';
import { authService } from '~/services/authService';
import { getEmailError } from '~/utils/validation';

/**
 * Asks for a reset link. The API answers the same whether or not the account exists, so the page always shows
 * "check your email" and never says which emails are registered. Sending again waits out the server's 60 s cooldown.
 */
function ForgotPassword() {
  const { t } = useTranslation();
  const { goSignIn } = useAppNavigate();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const secondsLeft = useCountdown(resendAt);

  const send = async (address: string) => {
    setIsLoading(true);
    try {
      await authService.forgotPassword(address);
      setSentTo(address);
      setResendAt(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
    } catch (err) {
      console.error('Forgot password error:', err);
      toast.error(t('forgotPassword.failed'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextError = getEmailError(email.trim());
    setError(nextError);
    if (!nextError) void send(email.trim());
  };

  return (
    <Card className="relative w-full max-w-md px-5 shadow-2xl sm:px-8">
      {sentTo ? (
        <div className="flex flex-col gap-4 text-center">
          <Heading level={1}>{t('forgotPassword.sentTitle')}</Heading>
          <Text variant="muted">{t('forgotPassword.sentDescription', { email: sentTo })}</Text>
          <Button variant="outline" disabled={secondsLeft > 0 || isLoading} onClick={() => void send(sentTo)}>
            {secondsLeft > 0
              ? t('forgotPassword.sendAgainIn', { seconds: secondsLeft })
              : t('forgotPassword.sendAgain')}
          </Button>
          <Button variant="link" onClick={() => goSignIn()}>
            {t('forgotPassword.backToSignIn')}
          </Button>
        </div>
      ) : (
        <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
          <div className="flex flex-col gap-2 text-center">
            <Heading level={1}>{t('forgotPassword.title')}</Heading>
            <Text variant="muted">{t('forgotPassword.description')}</Text>
          </div>
          <FormField
            id="email"
            label={t('common.email')}
            autoComplete="email"
            placeholder={t('placeholder.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error && t(error)}
          />
          <Button type="submit" size="lg" loading={isLoading}>
            {t('forgotPassword.submit')}
          </Button>
          <Button type="button" variant="link" onClick={() => goSignIn()}>
            {t('forgotPassword.backToSignIn')}
          </Button>
        </form>
      )}

      {isLoading && <LoadingOverlay />}
    </Card>
  );
}

export default ForgotPassword;
