import { Alert, AlertDescription, Button } from '@vulh/dsys';
import { useState } from 'react';

import { RESEND_COOLDOWN_SECONDS, TOO_MANY_REQUESTS } from '~/constants/auth';
import { useCountdown } from '~/hooks/useCountdown';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { retryAfterSeconds, unlockAt } from '~/utils/resendCooldown';

import { ResendActivationProps } from './types';

/**
 * "Resend activation email" button. After a send it shows a confirmation and counts down
 * ("Resend in 58s") until the next one is allowed; a 429 from the server syncs to its remaining time.
 */
export function ResendActivation({
  send,
  initialUnlockAt = 0,
  onRejected,
  variant = 'default',
}: ResendActivationProps) {
  const { t } = useTranslation();
  const [resendAvailableAt, setResendAvailableAt] = useState(initialUnlockAt);
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const secondsLeft = useCountdown(resendAvailableAt);
  const coolingDown = secondsLeft > 0;

  const resend = async () => {
    setIsSending(true);
    setFailed(false);
    try {
      await send();
      setSent(true);
      setResendAvailableAt(unlockAt(RESEND_COOLDOWN_SECONDS));
    } catch (error) {
      if (error instanceof ApiError && error.status === TOO_MANY_REQUESTS) {
        // A link went out moments ago (another tab, or sign-up): wait out the server's remaining time.
        setResendAvailableAt(unlockAt(retryAfterSeconds(error)));
      } else if (error instanceof ApiError && error.status < 500 && onRejected) {
        onRejected(error);
      } else {
        console.error('Resend activation error:', error);
        setFailed(true);
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {sent && coolingDown && (
        <Alert variant="success" role="status" className="text-left">
          <AlertDescription>{t('activate.sent')}</AlertDescription>
        </Alert>
      )}
      {failed && (
        <Alert variant="destructive" className="text-left">
          <AlertDescription>{t('activate.resendFailed')}</AlertDescription>
        </Alert>
      )}
      <Button
        variant={variant}
        size="lg"
        className="tabular-nums max-lg:h-11"
        loading={isSending}
        disabled={coolingDown}
        onClick={() => void resend()}
      >
        {coolingDown ? t('activate.resendIn', { seconds: secondsLeft }) : t('activate.resend')}
      </Button>
    </>
  );
}
