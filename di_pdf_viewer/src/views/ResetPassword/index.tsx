'use client';

import { Button, toast } from '@vulh/dsys';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';

import { AuthHeading, FormField } from '~/components/AuthForm';
import { ROUTES } from '~/constants/routes';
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
  const { goSignIn } = useAppNavigate();
  const token = useSearchParams().get('token');

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<ResetPasswordErrors>({});
  // One show/hide state for both password fields, so their eye icons stay in sync.
  const [passwordVisible, setPasswordVisible] = useState(false);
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
      <div className="flex flex-col gap-5">
        <AuthHeading title={t('resetPassword.invalidTitle')} subtitle={t('resetPassword.invalidDescription')} />
        <Button size="lg" className="max-lg:h-11" asChild>
          <Link href={ROUTES.AUTH.FORGOT_PASSWORD} replace>
            {t('resetPassword.requestNew')}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void handleSubmit(e)} noValidate>
      <AuthHeading title={t('resetPassword.title')} />
      <FormField
        id="new-password"
        label={t('resetPassword.newPassword')}
        autoComplete="new-password"
        isPassword
        passwordVisible={passwordVisible}
        onPasswordVisibleChange={setPasswordVisible}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password && t(errors.password)}
      />
      <FormField
        id="confirm-new-password"
        label={t('resetPassword.confirmPassword')}
        autoComplete="new-password"
        isPassword
        passwordVisible={passwordVisible}
        onPasswordVisibleChange={setPasswordVisible}
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={errors.confirm && t(errors.confirm)}
      />
      <Button type="submit" size="lg" className="max-lg:h-11" loading={isLoading}>
        {t('resetPassword.submit')}
      </Button>
    </form>
  );
}

export default ResetPassword;
