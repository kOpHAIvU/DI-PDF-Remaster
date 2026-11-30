'use client';

import { Button, Card, Heading, Text } from '@vulh/dsys';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';

import logo from '~/assets/svg/di-pdf-logo-v2.svg';
import { ErrorBanner, FormField, GoogleAuthButton, LoadingOverlay, OrDivider } from '~/components/AuthForm';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService } from '~/services/authService';
import { SUCCESS_MESSAGE } from '~/services/constants';
import { setToken } from '~/utils/authToken';
import { getEmailError, getPasswordError } from '~/utils/validation';

import { GOOGLE_ACCOUNT_ERROR, LOGIN_FIELD_ERRORS, SESSION_DAYS } from './constants';
import { AccountError, FieldErrors } from './types';

function SignIn() {
  const { t } = useTranslation();
  const { goHome, goSignUp, goForgotPassword } = useAppNavigate();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [accountError, setAccountError] = useState<AccountError>(searchParams.get('error')?.trim() as AccountError);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const nextErrors = { email: getEmailError(email), password: getPasswordError(password) };
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) return;

    setIsLoading(true);
    try {
      const res = await authService.login(email, password);
      if (res.message === SUCCESS_MESSAGE) {
        setToken(res.data.access_token, SESSION_DAYS);
        goHome();
      }
    } catch (error) {
      if (error instanceof ApiError && LOGIN_FIELD_ERRORS[error.message]) {
        setErrors({ email: LOGIN_FIELD_ERRORS[error.message] });
      } else if (error instanceof ApiError && error.message === GOOGLE_ACCOUNT_ERROR) {
        setAccountError('gmail-account');
      } else {
        console.error('Sign in error:', error);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="relative w-full max-w-md px-5 shadow-2xl sm:px-8">
      {/* A real <form> gives Enter-to-submit without a global keydown listener. */}
      <form className="flex flex-col gap-5" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="flex items-center justify-center gap-3">
          <Button variant="ghost" size="icon-lg" aria-label={t('common.home')} onClick={() => goHome()}>
            <Image className="size-8" src={logo} alt="" priority />
          </Button>
          <Heading level={1}>{t('common.signIn')}</Heading>
        </div>

        <GoogleAuthButton />
        <OrDivider />

        {accountError === 'default-account' && <ErrorBanner>{t('signIn.defaultAccountError')}</ErrorBanner>}
        {accountError === 'gmail-account' && <ErrorBanner>{t('signIn.googleAccountError')}</ErrorBanner>}

        <FormField
          id="email"
          label={t('common.email')}
          autoComplete="email"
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
        />
        <Button
          type="button"
          variant="link"
          size="sm"
          className="-mt-3 self-end px-1"
          onClick={() => goForgotPassword()}
        >
          {t('signIn.forgotPassword')}
        </Button>

        <Button type="submit" size="lg" className="mt-2" loading={isLoading}>
          {t('common.signIn')}
        </Button>

        <div className="flex items-center justify-center gap-1">
          <Text variant="muted">{t('signIn.noAccount')}</Text>
          <Button type="button" variant="link" size="sm" className="px-1" onClick={() => goSignUp()}>
            {t('common.signUp')}
          </Button>
        </div>
      </form>

      {isLoading && <LoadingOverlay />}
    </Card>
  );
}

export default SignIn;
