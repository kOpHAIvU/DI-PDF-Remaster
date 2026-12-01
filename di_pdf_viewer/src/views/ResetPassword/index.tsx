'use client';

import { Button, Card, Heading, Text, toast } from '@vulh/dsys';
import { useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';

import { FormField, LoadingOverlay } from '~/components/AuthForm';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService } from '~/services/authService';
import { PASSWORD_ERROR } from '~/services/constants';
import { getPasswordError } from '~/utils/validation';

import { ResetPasswordErrors } from './types';

/** Landing page of the reset email (`/auth/reset-password?token=…`). */
function ResetPassword() {
  const { t } = useTranslation();
  const { goSignIn, goForgotPassword } = useAppNavigate();
  const token = useSearchParams().get('token');

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<ResetPasswordErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isInvalid, setIsInvalid] = useState(!token);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;
    const nextErrors: ResetPasswordErrors = {
      password: getPasswordError(password),
      confirm: confirm === password ? null : 'validation.passwordMismatch',
    };
    setErrors(nextErrors);
    if (nextErrors.password || nextErrors.confirm) return;

    setIsLoading(true);
    try {
      await authService.resetPassword(token, password);
      toast.success(t('resetPassword.success'));
      goSignIn({ replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.message === PASSWORD_ERROR.INVALID_RESET_LINK) {
        setIsInvalid(true);
      } else {
        console.error('Reset password error:', error);
        toast.error(t('resetPassword.failed'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isInvalid) {
    return (
      <Card className="w-full max-w-md px-5 text-center shadow-2xl sm:px-8">
        <Heading level={1}>{t('resetPassword.invalidTitle')}</Heading>
        <Text variant="muted">{t('resetPassword.invalidDescription')}</Text>
        <Button onClick={() => goForgotPassword({ replace: true })}>{t('resetPassword.requestNew')}</Button>
      </Card>
    );
  }

  return (
    <Card className="relative w-full max-w-md px-5 shadow-2xl sm:px-8">
      <form className="flex flex-col gap-5" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <Heading level={1} className="text-center">
          {t('resetPassword.title')}
        </Heading>
        <FormField
          id="new-password"
          label={t('resetPassword.newPassword')}
          autoComplete="new-password"
          isPassword
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password && t(errors.password)}
        />
        <FormField
          id="confirm-new-password"
          label={t('resetPassword.confirmPassword')}
          autoComplete="new-password"
          isPassword
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm && t(errors.confirm)}
        />
        <Button type="submit" size="lg" loading={isLoading}>
          {t('resetPassword.submit')}
        </Button>
      </form>

      {isLoading && <LoadingOverlay />}
    </Card>
  );
}

export default ResetPassword;
