import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { Alert, AlertDescription, Button, cn, Icon, Input, Label, Separator, Spinner, Text } from '@vulh/dsys';
import { ComponentProps, ReactNode, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { authService } from '~/services/authService';

/** Pieces shared by the SignIn and SignUp pages. */

const GOOGLE_LOGO = 'https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg';

export function GoogleAuthButton() {
  const { t } = useTranslation();

  return (
    <Button variant="outline" size="lg" asChild>
      <a href={authService.googleLoginUrl} rel="noopener noreferrer">
        <img className="size-4" src={GOOGLE_LOGO} alt="" />
        {t('common.continueWithGoogle')}
      </a>
    </Button>
  );
}

export function OrDivider() {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-3">
      <Separator className="flex-1" />
      <Text variant="muted" size="xs" className="uppercase" asChild>
        <span>{t('common.or')}</span>
      </Text>
      <Separator className="flex-1" />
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
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        <Text variant="destructive" asChild>
          <span aria-hidden>*</span>
        </Text>
      </Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type={isPassword && !visible ? 'password' : 'text'}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn(isPassword && 'pr-10', className)}
          {...inputProps}
        />
        {isPassword && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-0.5 -translate-y-1/2 text-muted-foreground"
            aria-label={visible ? t('common.hidePassword') : t('common.showPassword')}
            onClick={() => setVisible((prev) => !prev)}
          >
            <Icon icon={visible ? faEye : faEyeSlash} />
          </Button>
        )}
      </div>
      {error && (
        <Text id={errorId} variant="destructive" size="xs">
          {error}
        </Text>
      )}
    </div>
  );
}

export function LoadingOverlay() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 rounded-xl bg-background/80 backdrop-blur-xs"
    >
      <Spinner label="" size="xl" className="text-primary" />
      <Text weight="medium">{t('common.loading')}...</Text>
    </div>
  );
}

export function ErrorBanner({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
