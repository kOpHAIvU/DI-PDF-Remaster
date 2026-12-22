import {
  Alert,
  AlertDescription,
  Button,
  DialogFooter,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
} from '@vulh/dsys';
import { FormEvent, useId, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { accessTokenService } from '~/services/accessTokenService';
import { ApiError } from '~/services/apiClient';
import { ACCESS_TOKEN_LIMIT_ERROR } from '~/services/constants';

import {
  ACCESS_TOKEN_EXPIRY_DAYS,
  ACCESS_TOKEN_NAME_MAX_LENGTH,
  DEFAULT_ACCESS_TOKEN_EXPIRY_DAYS,
  MAX_ACTIVE_ACCESS_TOKENS,
} from './constants';
import { CreateTokenForm, CreateTokenStepProps } from './types';

/** Step 2: a name and an expiry, and what the token gives access to. A failure keeps what was typed. */
export function CreateTokenStep({ onBack, onCreated }: CreateTokenStepProps) {
  const { t } = useTranslation();
  const id = useId();
  const [form, setForm] = useState<CreateTokenForm>({ name: '', expiresInDays: DEFAULT_ACCESS_TOKEN_EXPIRY_DAYS });
  const [nameError, setNameError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setNameError('validation.required');
      return;
    }
    setNameError(null);
    setFailure(null);
    setIsSaving(true);
    try {
      onCreated(await accessTokenService.create(name, form.expiresInDays));
    } catch (error) {
      console.error('Create access token error:', error);
      const atLimit = error instanceof ApiError && error.message === ACCESS_TOKEN_LIMIT_ERROR;
      setFailure(atLimit ? 'accessTokens.limitReached' : 'accessTokens.createFailed');
      setIsSaving(false);
    }
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <Field data-invalid={!!nameError} className="gap-2">
        <FieldLabel htmlFor={`${id}-name`}>{t('accessTokens.name')}</FieldLabel>
        <Input
          id={`${id}-name`}
          autoFocus
          autoComplete="off"
          maxLength={ACCESS_TOKEN_NAME_MAX_LENGTH}
          placeholder={t('accessTokens.namePlaceholder')}
          value={form.name}
          aria-invalid={!!nameError}
          aria-describedby={`${id}-name-hint`}
          onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
        />
        {nameError ? (
          <FieldError id={`${id}-name-hint`}>{t(nameError)}</FieldError>
        ) : (
          <FieldDescription id={`${id}-name-hint`}>{t('accessTokens.nameHint')}</FieldDescription>
        )}
      </Field>

      <Field className="gap-2">
        <FieldLabel htmlFor={`${id}-expiry`}>{t('accessTokens.expiry')}</FieldLabel>
        <NativeSelect
          id={`${id}-expiry`}
          value={form.expiresInDays}
          onChange={(event) => setForm((prev) => ({ ...prev, expiresInDays: Number(event.target.value) }))}
        >
          {ACCESS_TOKEN_EXPIRY_DAYS.map((days) => (
            <NativeSelectOption key={days} value={days}>
              {t('accessTokens.expiryDays', { count: days })}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      <Alert variant="info">
        <AlertDescription>{t('accessTokens.notice')}</AlertDescription>
      </Alert>

      {failure && (
        <Alert variant="destructive">
          <AlertDescription>{t(failure, { limit: MAX_ACTIVE_ACCESS_TOKENS })}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onBack} disabled={isSaving}>
          {t('accessTokens.back')}
        </Button>
        <Button type="submit" loading={isSaving}>
          {t('accessTokens.create')}
        </Button>
      </DialogFooter>
    </form>
  );
}
