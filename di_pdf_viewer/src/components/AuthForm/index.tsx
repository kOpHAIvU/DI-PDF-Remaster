import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  cn,
  Field,
  FieldError,
  FieldLabel,
  FieldSeparator,
  Heading,
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Text,
} from '@vulh/dsys';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';

import logo from '~/assets/svg/di-pdf-logo-v2.svg';
import { ROUTES } from '~/constants/routes';
import { useTranslation } from '~/hooks/useTranslation';
import { authService } from '~/services/authService';

import { GOOGLE_LOGO } from './constants';
import { AuthAlertProps, AuthHeadingProps, FormFieldProps, GoogleAuthButtonProps } from './types';

/** Logo + product name, top left of the auth shell; links Home. */
export function BrandLink() {
  const { t } = useTranslation();

  return (
    <Link
      href={ROUTES.HOME}
      className="flex w-fit items-center gap-2 rounded-md text-lg font-semibold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <Image className="size-7" src={logo} alt="" priority />
      {t('app.brand')}
    </Link>
  );
}

/** Page title (the only h1) and optional subtitle. */
export function AuthHeading({ title, subtitle }: AuthHeadingProps) {
  return (
    <div className="flex flex-col gap-2">
      <Heading level={1} className="text-[26px]/8 font-medium tracking-normal md:text-3xl">
        {title}
      </Heading>
      {subtitle && (
        <Text variant="muted" className="text-[15px]">
          {subtitle}
        </Text>
      )}
    </div>
  );
}

export function GoogleAuthButton({ disabled = false }: GoogleAuthButtonProps) {
  const { t } = useTranslation();

  const content = (
    <>
      {/* External URL: next/image would need a remotePatterns entry for little gain. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="size-4" src={GOOGLE_LOGO} alt="" />
      {t('common.continueWithGoogle')}
    </>
  );

  // An <a> can't be disabled, so a blocked button renders as a real disabled <button>.
  if (disabled) {
    return (
      <Button type="button" variant="outline" size="lg" className="max-lg:h-11" disabled>
        {content}
      </Button>
    );
  }

  return (
    <Button variant="outline" size="lg" className="max-lg:h-11" asChild>
      <a href={authService.googleLoginUrl} rel="noopener noreferrer">
        {content}
      </a>
    </Button>
  );
}

export function OrDivider() {
  const { t } = useTranslation();

  // The label sits on the page surface, so its background matches the page.
  return (
    <FieldSeparator className="text-xs *:data-[slot=field-separator-content]:bg-background">
      {t('common.or')}
    </FieldSeparator>
  );
}

export function FormField({
  id,
  label,
  error,
  isPassword,
  passwordVisible,
  onPasswordVisibleChange,
  labelAction,
  className,
  ...inputProps
}: FormFieldProps) {
  const { t } = useTranslation();
  const [ownVisible, setOwnVisible] = useState(false);
  const visible = passwordVisible ?? ownVisible;
  const toggleVisible = () => (onPasswordVisibleChange ?? setOwnVisible)(!visible);
  const errorId = `${id}-error`;

  return (
    <Field data-invalid={!!error} className="gap-2">
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>
          {label}
          <span aria-hidden className="text-destructive">
            *
          </span>
        </FieldLabel>
        {labelAction}
      </div>
      {/* 44 px targets and 16 px text below `lg`: touch-sized, and iOS Safari won't zoom on focus. */}
      <InputGroup className="max-lg:h-11">
        <InputGroupInput
          id={id}
          name={id}
          type={isPassword && !visible ? 'password' : 'text'}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn('max-lg:text-base', className)}
          {...inputProps}
        />
        {isPassword && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              className="text-muted-foreground"
              aria-label={visible ? t('common.hidePassword') : t('common.showPassword')}
              // Out of the Tab order, and a click keeps focus (and the caret) in the password field.
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={toggleVisible}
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

export function AuthAlert({ variant = 'destructive', title, children }: AuthAlertProps) {
  return (
    <Alert variant={variant}>
      {/* dsys clamps titles to one line with tight tracking; the wireframe wraps and keeps normal tracking. */}
      {title && <AlertTitle className="line-clamp-none tracking-normal">{title}</AlertTitle>}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
