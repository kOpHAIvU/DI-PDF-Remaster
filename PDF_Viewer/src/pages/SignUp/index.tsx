import { faSpinner, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { FormEvent, useState } from 'react';

import logo from '~/assets/images/logo.png';
import emailIcon from '~/assets/svg/email.svg';
import { FormField, GoogleAuthButton, LoadingOverlay, OrDivider } from '~/components/AuthForm';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService, SUCCESS_MESSAGE } from '~/services/authService';
import { getEmailError, getPasswordError } from '~/utils/validation';

const GMAIL_USED_ERROR = 'Gmail has been used.';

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

function VerifyEmailDialog({ email, onClose, onResend }: { email: string; onClose: () => void; onResend: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex max-w-md flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center shadow-2xl"
      >
        <button
          type="button"
          aria-label="Close"
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
          onClick={onClose}
        >
          <FontAwesomeIcon icon={faXmark} className="h-5 w-5" />
        </button>
        <img className="h-20 w-20" src={emailIcon} alt="Email verification" />
        <h2 className="text-[2rem] font-bold text-foreground">{t('signUp.verifyEmailTitle')}</h2>
        <p className="text-[1.4rem] text-muted-foreground">
          {t('signUp.verifyEmailSent')} <strong className="text-foreground">{email}</strong>. {t('signUp.checkInbox')}.
        </p>
        <div className="flex items-center gap-1.5 text-[1.3rem]">
          <span className="text-muted-foreground">{t('signUp.noEmail')}</span>
          <button type="button" className="font-semibold text-brand hover:underline" onClick={onResend}>
            {t('signUp.resendLink')}
          </button>
        </div>
      </div>
    </div>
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
      if (res.message === SUCCESS_MESSAGE) setShowVerifyDialog(true);
    } catch (error) {
      if (error instanceof ApiError && error.message === GMAIL_USED_ERROR) {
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
    <div className="absolute right-[5vw] top-[3vh] flex max-h-[94vh] w-[90vw] max-w-[480px] flex-col justify-center overflow-y-auto rounded-2xl border border-border/80 bg-card/95 p-8 shadow-2xl backdrop-blur lg:right-[8vw]">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <button type="button" className="flex items-center justify-center gap-2" onClick={() => goHome()}>
          <img className="h-12 w-12" src={logo} alt="Logo" />
          <h1 className="text-[2.6rem] font-bold text-foreground">{t('common.signUp')}</h1>
        </button>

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

        <label htmlFor="acceptTerms" className="flex cursor-pointer items-center gap-2 pt-1">
          <Checkbox
            id="acceptTerms"
            checked={acceptTerms}
            onCheckedChange={(checked) => setAcceptTerms(Boolean(checked))}
          />
          <span className="select-none text-[1.3rem] text-muted-foreground">
            {t('signUp.acceptAll')}{' '}
            <strong className="text-foreground hover:underline">{t('signUp.termsOfService')}</strong> {t('common.and')}{' '}
            <strong className="text-foreground hover:underline">{t('signUp.privacyPolicy')}</strong>
          </span>
        </label>

        <Button
          type="submit"
          variant="brand"
          size="lg"
          className="mt-1 h-11 text-[1.6rem] font-semibold tracking-wide disabled:opacity-50"
          disabled={!acceptTerms || isLoading}
        >
          {isLoading && <FontAwesomeIcon icon={faSpinner} className="mr-2 animate-spin" />}
          {t('common.signUp')}
        </Button>

        <div className="flex items-center justify-center gap-2 text-[1.4rem]">
          <span className="text-muted-foreground">{t('signUp.haveAccount')}</span>
          <button type="button" className="font-semibold text-brand hover:underline" onClick={() => goSignIn()}>
            {t('common.signIn')}
          </button>
        </div>
      </form>

      {isLoading && <LoadingOverlay />}

      {showVerifyDialog && (
        <VerifyEmailDialog
          email={form.email}
          onClose={() => setShowVerifyDialog(false)}
          onResend={() => void submit(authService.resendVerificationLink)}
        />
      )}
    </div>
  );
}

export default SignUp;
