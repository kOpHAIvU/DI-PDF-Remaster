'use client';

import { Button, Checkbox, Field, FieldLabel, Text } from '@vulh/dsys';
import Link from 'next/link';
import { FormEvent, useState } from 'react';

import { AuthAlert, AuthHeading, FormField, GoogleAuthButton, OrDivider } from '~/components/AuthForm';
import { EMAIL_INPUT_PROPS } from '~/constants/auth';
import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService } from '~/services/authService';
import { SUCCESS_MESSAGE } from '~/services/constants';
import { savePendingActivation } from '~/utils/pendingActivation';
import { getEmailError, getPasswordError } from '~/utils/validation';

import { EMPTY_FORM, GMAIL_USED_ERROR } from './constants';
import { FieldErrors, SignUpForm } from './types';

const validate = (form: SignUpForm): FieldErrors => ({
  fullName: form.fullName.trim() ? null : 'validation.required',
  email: getEmailError(form.email),
  password: getPasswordError(form.password),
  confirmPassword: form.confirmPassword === form.password ? null : 'validation.passwordMismatch',
});

function SignUp() {
  const { t } = useTranslation();
  const { goVerifyEmail } = useAppNavigate();

  const [form, setForm] = useState<SignUpForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [acceptTerms, setAcceptTerms] = useState(false);
  // One show/hide state for both password fields, so their eye icons stay in sync.
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const updateField = (field: keyof SignUpForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const fieldError = (field: keyof SignUpForm) => {
    const key = errors[field];
    return key ? t(key) : null;
  };

  const submit = async () => {
    setIsLoading(true);
    setSubmitFailed(false);
    try {
      const res = await authService.register({ fullName: form.fullName, gmail: form.email, password: form.password });
      if (res.message === SUCCESS_MESSAGE) {
        // The "Check your email" page reads the address (and when it was sent, for the resend countdown).
        savePendingActivation({ gmail: res.data.gmail, sentAt: Date.now() });
        goVerifyEmail();
      }
    } catch (error) {
      if (error instanceof ApiError && error.message === GMAIL_USED_ERROR) {
        setErrors({ email: 'validation.gmailUsed' });
      } else {
        console.error('Sign up error:', error);
        setSubmitFailed(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!acceptTerms) return;

    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    void submit();
  };

  return (
    <form className="flex flex-1 flex-col gap-5 md:flex-none" onSubmit={handleSubmit} noValidate>
      <AuthHeading title={t('common.signUp')} />

      <GoogleAuthButton disabled={isLoading} />
      <OrDivider />

      {submitFailed && <AuthAlert title={t('signUp.failedTitle')}>{t('signUp.failed')}</AuthAlert>}

      <FormField
        id="fullName"
        label={t('signUp.fullName')}
        autoComplete="name"
        placeholder={t('placeholder.fullName')}
        value={form.fullName}
        onChange={updateField('fullName')}
        error={fieldError('fullName')}
      />
      <FormField
        id="email"
        label={t('common.email')}
        autoComplete="email"
        {...EMAIL_INPUT_PROPS}
        placeholder={t('placeholder.email')}
        value={form.email}
        onChange={updateField('email')}
        error={fieldError('email')}
      />
      <FormField
        id="password"
        label={t('common.password')}
        autoComplete="new-password"
        placeholder={t('placeholder.password')}
        isPassword
        passwordVisible={passwordVisible}
        onPasswordVisibleChange={setPasswordVisible}
        value={form.password}
        onChange={updateField('password')}
        error={fieldError('password')}
      />
      <FormField
        id="confirmPassword"
        label={t('signUp.confirmPassword')}
        autoComplete="new-password"
        placeholder={t('placeholder.confirmPassword')}
        isPassword
        passwordVisible={passwordVisible}
        onPasswordVisibleChange={setPasswordVisible}
        value={form.confirmPassword}
        onChange={updateField('confirmPassword')}
        error={fieldError('confirmPassword')}
      />

      <Field orientation="horizontal" className="items-center gap-2 pt-1">
        <Checkbox
          id="acceptTerms"
          checked={acceptTerms}
          onCheckedChange={(checked) => setAcceptTerms(Boolean(checked))}
        />
        <FieldLabel htmlFor="acceptTerms" className="cursor-pointer font-normal text-muted-foreground">
          <span>
            {t('signUp.acceptAll')}{' '}
            <Text weight="semibold" asChild>
              <strong>{t('signUp.termsOfService')}</strong>
            </Text>{' '}
            {t('common.and')}{' '}
            <Text weight="semibold" asChild>
              <strong>{t('signUp.privacyPolicy')}</strong>
            </Text>
          </span>
        </FieldLabel>
      </Field>

      <Button type="submit" size="lg" className="mt-1 max-lg:h-11" disabled={!acceptTerms} loading={isLoading}>
        {t('signUp.createAccount')}
      </Button>

      <div className="flex items-center justify-center gap-1 max-md:mt-auto">
        <Text variant="muted">{t('signUp.haveAccount')}</Text>
        <Button variant="link" size="sm" className="px-1" asChild>
          <Link href={ROUTES.AUTH.SIGN_IN}>{t('common.signIn')}</Link>
        </Button>
      </div>
    </form>
  );
}

export default SignUp;
