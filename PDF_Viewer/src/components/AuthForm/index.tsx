import { faEye, faEyeSlash, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ComponentProps, ReactNode, useState } from 'react';

import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { useTranslation } from '~/hooks/useTranslation';
import { cn } from '~/lib/utils';
import { authService } from '~/services/authService';

/** Pieces shared by the SignIn and SignUp pages. */

const GOOGLE_LOGO = 'https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg';

export function GoogleAuthButton() {
  const { t } = useTranslation();

  return (
    <a
      href={authService.googleLoginUrl}
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-3 rounded-xl border border-input bg-background py-2.5 shadow-sm transition-all hover:bg-accent hover:shadow"
    >
      <img className="h-5 w-5" src={GOOGLE_LOGO} alt="Google Logo" />
      <span className="text-[1.6rem] font-medium text-foreground">{t('common.continueWithGoogle')}</span>
    </a>
  );
}

export function OrDivider() {
  const { t } = useTranslation();

  return (
    <div className="my-1 flex items-center gap-3">
      <span className="h-[1px] flex-1 bg-border" />
      <span className="text-[1.3rem] uppercase text-muted-foreground">{t('common.or')}</span>
      <span className="h-[1px] flex-1 bg-border" />
    </div>
  );
}

type InputProps = ComponentProps<typeof Input>;

interface FormFieldProps extends Omit<InputProps, 'id'> {
  id: string;
  label: ReactNode;
  /** Already-translated error message; field is highlighted when set. */
  error?: string | null;
  /** Renders a show/hide toggle and switches the input type. */
  isPassword?: boolean;
}

export function FormField({ id, label, error, isPassword, className, ...inputProps }: FormFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <Label htmlFor={id} className="text-[1.4rem] font-medium text-foreground">
          {label}
        </Label>
        <span className="text-destructive">*</span>
      </div>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type={isPassword && !visible ? 'password' : 'text'}
          aria-invalid={!!error}
          className={cn(
            'h-11 text-[1.4rem]',
            isPassword && 'pr-10',
            error && 'border-destructive focus-visible:ring-destructive',
            className,
          )}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => setVisible((prev) => !prev)}
          >
            <FontAwesomeIcon icon={visible ? faEye : faEyeSlash} />
          </button>
        )}
      </div>
      {error && <span className="text-[1.2rem] text-destructive">{error}</span>}
    </div>
  );
}

export function LoadingOverlay() {
  const { t } = useTranslation();

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center rounded-2xl bg-background/80 backdrop-blur-sm">
      <FontAwesomeIcon icon={faSpinner} className="h-10 w-10 animate-spin text-brand" />
      <p className="mt-2 text-[1.6rem] font-medium text-foreground">{t('common.loading')}...</p>
    </div>
  );
}

export function ErrorBanner({ children }: { children: ReactNode }) {
  return <div className="rounded-lg bg-destructive/10 p-3 text-[1.3rem] text-destructive">{children}</div>;
}
