import {
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Heading,
  Label,
  Text,
} from '@vulh/dsys';
import { FormEvent, useState } from 'react';

import logo from '~/assets/images/logo.png';
import emailIcon from '~/assets/svg/email.svg';
import { FormField, GoogleAuthButton, LoadingOverlay, OrDivider } from '~/components/AuthForm';
import { RESEND_COOLDOWN_SECONDS } from '~/constants/auth';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useCountdown } from '~/hooks/useCountdown';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService, SUCCESS_MESSAGE } from '~/services/authService';
import { getEmailError, getPasswordError } from '~/utils/validation';

const GMAIL_USED_ERROR = 'Gmail has been used.';
const TOO_MANY_REQUESTS = 429;

const retryAfterSeconds = (error: ApiError) => {
  const retryAfter = (error.body as { retryAfter?: unknown } | undefined)?.retryAfter;
  return typeof retryAfter === 'number' && retryAfter > 0 ? retryAfter : RESEND_COOLDOWN_SECONDS;
};

interface SignUpForm {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

type FieldErrors = Partial<Record<keyof SignUpForm, string | null>>;

const EMPTY_FORM: SignUpForm = { fullName: '', email: '', password: '', confirmPassword: '' };

const validate = (form: SignUpForm): FieldErrors => ({
  fullName: form.fullName.trim() ? null : 'validation.required',
  email: getEmailError(form.email),
  password: getPasswordError(form.password),
  confirmPassword: form.confirmPassword === form.password ? null : 'validation.passwordMismatch',
});

function VerifyEmailDialog({
  email,
  open,
  onClose,
  resendAvailableAt,
  onResend,
}: {
  email: string;
  open: boolean;
  onClose: () => void;
  /** Epoch ms when the resend button unlocks. */
  resendAvailableAt: number;
  onResend: () => void;
}) {
  const { t } = useTranslation();
  const secondsLeft = useCountdown(resendAvailableAt);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t('common.close')} className="items-center text-center">
        <img className="mx-auto size-12" src={emailIcon} alt="" />
        <DialogHeader className="items-center text-center">
          <DialogTitle>{t('signUp.verifyEmailTitle')}</DialogTitle>
          <DialogDescription>
            {t('signUp.verifyEmailSent')}{' '}
            <Text weight="semibold" asChild>
              <strong>{email}</strong>
            </Text>
            . {t('signUp.checkInbox')}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-center gap-1">
          <Text variant="muted">{t('signUp.noEmail')}</Text>
          <Button variant="link" size="sm" className="px-1" disabled={secondsLeft > 0} onClick={onResend}>
            {secondsLeft > 0 ? t('signUp.resendLinkIn', { seconds: secondsLeft }) : t('signUp.resendLink')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SignUp() {
  const { t } = useTranslation();
  const { goHome, goSignIn } = useAppNavigate();

  const [form, setForm] = useState<SignUpForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showVerifyDialog, setShowVerifyDialog] = useState(false);
  const [resendAvailableAt, setResendAvailableAt] = useState(0);

  const startResendCooldown = (seconds: number) => setResendAvailableAt(Date.now() + seconds * 1000);

  const updateField = (field: keyof SignUpForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const fieldError = (field: keyof SignUpForm) => {
    const key = errors[field];
    return key ? t(key) : null;
  };

  const payload = () => ({ fullName: form.fullName, gmail: form.email, password: form.password });

  const submit = async (request: typeof authService.register) => {
    setIsLoading(true);
    try {
      const res = await request(payload());
      if (res.message === SUCCESS_MESSAGE) {
        // Both register and resend just sent an email, so both start the cooldown.
        startResendCooldown(RESEND_COOLDOWN_SECONDS);
        setShowVerifyDialog(true);
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === TOO_MANY_REQUESTS) {
        // Server still in cooldown (e.g. page reloaded or another tab resent): sync to its remaining time.
        startResendCooldown(retryAfterSeconds(error));
      } else if (error instanceof ApiError && error.message === GMAIL_USED_ERROR) {
        setErrors({ email: 'validation.gmailUsed' });
      } else {
        console.error('Sign up error:', error);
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

    void submit(authService.register);
  };

  return (
    <Card className="relative w-full max-w-md px-5 shadow-2xl sm:px-8">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <div className="flex items-center justify-center gap-3">
          <Button type="button" variant="ghost" size="icon-lg" aria-label={t('common.home')} onClick={() => goHome()}>
            <img className="size-8" src={logo} alt="" />
          </Button>
          <Heading level={1}>{t('common.signUp')}</Heading>
        </div>

        <GoogleAuthButton />
        <OrDivider />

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
          value={form.confirmPassword}
          onChange={updateField('confirmPassword')}
          error={fieldError('confirmPassword')}
        />

        <div className="flex items-center gap-2 pt-1">
          <Checkbox
            id="acceptTerms"
            checked={acceptTerms}
            onCheckedChange={(checked) => setAcceptTerms(Boolean(checked))}
          />
          <Label htmlFor="acceptTerms" className="cursor-pointer font-normal text-muted-foreground">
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
          </Label>
        </div>

        <Button type="submit" size="lg" className="mt-1" disabled={!acceptTerms} loading={isLoading}>
          {t('common.signUp')}
        </Button>

        <div className="flex items-center justify-center gap-1">
          <Text variant="muted">{t('signUp.haveAccount')}</Text>
          <Button type="button" variant="link" size="sm" className="px-1" onClick={() => goSignIn()}>
            {t('common.signIn')}
          </Button>
        </div>
      </form>

      {isLoading && <LoadingOverlay />}

      <VerifyEmailDialog
        email={form.email}
        open={showVerifyDialog}
        onClose={() => setShowVerifyDialog(false)}
        resendAvailableAt={resendAvailableAt}
        onResend={() => void submit(authService.resendVerificationLink)}
      />
    </Card>
  );
}

export default SignUp;
