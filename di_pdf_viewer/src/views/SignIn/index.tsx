'use client';

import { Button, Text } from '@vulh/dsys';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';

import { AuthAlert, AuthHeading, FormField, GoogleAuthButton, OrDivider } from '~/components/AuthForm';
import { ResendActivation } from '~/components/ResendActivation';
import { EMAIL_INPUT_PROPS } from '~/constants/auth';
import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService } from '~/services/authService';
import { SUCCESS_MESSAGE } from '~/services/constants';
import { setToken } from '~/utils/authToken';
import { getEmailError, getRequiredError } from '~/utils/validation';

import {
  ACCOUNT_INACTIVE_ERROR,
  GOOGLE_ACCOUNT_ERROR,
  LOGIN_FIELD_ERRORS,
  SERVER_ERROR_STATUS,
  SESSION_DAYS,
} from './constants';
import { AccountError, FieldErrors, SubmitError } from './types';

function SignIn() {
  const { t } = useTranslation();
  const { goHome } = useAppNavigate();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [accountError, setAccountError] = useState<AccountError>(searchParams.get('error')?.trim() as AccountError);
  const [submitError, setSubmitError] = useState<SubmitError>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    // Sign-in only checks that a password was typed; strength rules belong to sign-up.
    const nextErrors = {
      email: getEmailError(email),
      password: getRequiredError(password, 'validation.passwordRequired'),
    };
    setErrors(nextErrors);
    setSubmitError(null);
    if (nextErrors.email || nextErrors.password) return;

    setIsLoading(true);
    try {
      const res = await authService.login(email, password);
      if (res.message === SUCCESS_MESSAGE) {
        setToken(res.data.access_token, SESSION_DAYS);
        goHome();
      }
    } catch (error) {
      if (error instanceof ApiError && error.message === ACCOUNT_INACTIVE_ERROR) {
        setSubmitError('inactive');
      } else if (error instanceof ApiError && LOGIN_FIELD_ERRORS[error.message]) {
        setErrors({ email: LOGIN_FIELD_ERRORS[error.message] });
      } else if (error instanceof ApiError && error.message === GOOGLE_ACCOUNT_ERROR) {
        setAccountError('gmail-account');
      } else if (error instanceof ApiError && error.status < SERVER_ERROR_STATUS) {
        setSubmitError('invalid-credentials');
      } else {
        console.error('Sign in error:', error);
        setSubmitError('network');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // A real <form> gives Enter-to-submit without a global keydown listener.
    <form className="flex flex-1 flex-col gap-5 md:flex-none" onSubmit={(e) => void handleSubmit(e)} noValidate>
      <AuthHeading title={t('common.signIn')} subtitle={t('signIn.subtitle')} />

      <GoogleAuthButton disabled={isLoading} />
      <OrDivider />

      {accountError === 'default-account' && <AuthAlert>{t('signIn.defaultAccountError')}</AuthAlert>}
      {accountError === 'gmail-account' && <AuthAlert>{t('signIn.googleAccountError')}</AuthAlert>}
      {accountError === 'google-failed' && (
        <AuthAlert variant="warning" title={t('signIn.googleFailedTitle')}>
          {t('signIn.googleFailed')}
        </AuthAlert>
      )}
      {submitError === 'invalid-credentials' && (
        <AuthAlert title={t('signIn.invalidCredentialsTitle')}>
          {t('signIn.invalidCredentials')}{' '}
          <Link href={ROUTES.AUTH.FORGOT_PASSWORD} className="font-medium underline underline-offset-4">
            {t('signIn.resetPasswordLink')}
          </Link>
        </AuthAlert>
      )}
      {submitError === 'inactive' && (
        <>
          <AuthAlert variant="warning" title={t('signIn.inactiveTitle')}>
            {t('signIn.inactive')}
          </AuthAlert>
          {/* The backend only says "not active" after the right password, so offering a resend leaks nothing. */}
          <ResendActivation variant="outline" send={() => authService.resendVerificationLink(email)} />
        </>
      )}
      {submitError === 'network' && (
        <AuthAlert title={t('signIn.networkErrorTitle')}>{t('signIn.networkError')}</AuthAlert>
      )}

      <FormField
        id="email"
        label={t('common.email')}
        autoComplete="email"
        {...EMAIL_INPUT_PROPS}
        placeholder={t('placeholder.email')}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email && t(errors.email)}
      />
      <FormField
        id="password"
        label={t('common.password')}
        autoComplete="current-password"
        placeholder={t('placeholder.password')}
        isPassword
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password && t(errors.password)}
        labelAction={
          <Link
            href={ROUTES.AUTH.FORGOT_PASSWORD}
            className="rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {t('signIn.forgotPassword')}
          </Link>
        }
      />

      <Button type="submit" size="lg" className="mt-1 max-lg:h-11" loading={isLoading}>
        {isLoading ? t('signIn.submitting') : t('common.signIn')}
      </Button>

      <div className="flex items-center justify-center gap-1 max-md:mt-auto">
        <Text variant="muted">{t('signIn.noAccount')}</Text>
        <Button variant="link" size="sm" className="px-1" asChild>
          <Link href={ROUTES.AUTH.SIGN_UP}>{t('common.signUp')}</Link>
        </Button>
      </div>
    </form>
  );
}

export default SignIn;
