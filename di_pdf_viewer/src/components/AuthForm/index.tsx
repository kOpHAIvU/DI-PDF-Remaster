import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  Button,
  Field,
  FieldError,
  FieldLabel,
  FieldSeparator,
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Spinner,
  Text,
} from '@vulh/dsys';
import { ReactNode, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { authService } from '~/services/authService';

import { GOOGLE_LOGO } from './constants';
import { FormFieldProps } from './types';

export function GoogleAuthButton() {
  const { t } = useTranslation();

  return (
    <Button variant="outline" size="lg" asChild>
      <a href={authService.googleLoginUrl} rel="noopener noreferrer">
        {/* External URL: next/image would need a remotePatterns entry for little gain. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="size-4" src={GOOGLE_LOGO} alt="" />
        {t('common.continueWithGoogle')}
      </a>
    </Button>
  );
}

export function OrDivider() {
  const { t } = useTranslation();

  // The label sits on the card surface, so its background matches the card instead of the page.
  return (
    <FieldSeparator className="text-xs uppercase *:data-[slot=field-separator-content]:bg-card">
      {t('common.or')}
    </FieldSeparator>
  );
}

export function FormField({ id, label, error, isPassword, className, ...inputProps }: FormFieldProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;

  return (
    <Field data-invalid={!!error} className="gap-2">
      <FieldLabel htmlFor={id}>
        {label}
        <span aria-hidden className="text-destructive">
          *
        </span>
      </FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          name={id}
          type={isPassword && !visible ? 'password' : 'text'}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={className}
          {...inputProps}
        />
        {isPassword && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              className="text-muted-foreground"
              aria-label={visible ? t('common.hidePassword') : t('common.showPassword')}
              onClick={() => setVisible((prev) => !prev)}
            >
              <Icon icon={visible ? faEye : faEyeSlash} />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      {error && (
        <FieldError id={errorId} className="text-xs">
          {error}
        </FieldError>
      )}
    </Field>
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
