import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@vulh/dsys';
import { FormEvent, useState } from 'react';

import { FOLDER_NAME_MAX } from '~/constants/organize';
import { useTranslation } from '~/hooks/useTranslation';

import { FolderNameDialogProps } from './types';

/** New folder and Rename folder: one field, errors under it (name taken, invalid, too deep). */
export function FolderNameDialog({
  open,
  mode,
  initialName,
  isBusy,
  errorKey,
  errorValues,
  onCancel,
  onSubmit,
}: FolderNameDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent closeLabel={t('common.close')} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(mode === 'create' ? 'folder.new' : 'folder.rename')}</DialogTitle>
        </DialogHeader>
        {open && (
          <FolderNameForm
            initialName={initialName ?? t('folder.untitled')}
            submitLabel={t(mode === 'create' ? 'folder.create' : 'dashboard.actions.rename')}
            error={errorKey ? t(errorKey, errorValues) : null}
            isBusy={isBusy}
            onCancel={onCancel}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FolderNameForm({
  initialName,
  submitLabel,
  error,
  isBusy,
  onCancel,
  onSubmit,
}: {
  initialName: string;
  submitLabel: string;
  error: string | null;
  isBusy: boolean;
  onCancel: () => void;
  onSubmit: (name: string) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const invalid = name.includes('/');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || invalid) return;
    onSubmit(name.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Field data-invalid={!!error || invalid || undefined}>
        <FieldLabel htmlFor="folder-name">{t('folder.name')}</FieldLabel>
        <Input
          id="folder-name"
          value={name}
          maxLength={FOLDER_NAME_MAX}
          autoFocus
          aria-invalid={!!error || invalid}
          aria-describedby={error || invalid ? 'folder-name-error' : undefined}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setName(event.target.value)}
        />
        {(error || invalid) && (
          <FieldError id="folder-name-error">{invalid ? t('folder.nameInvalid') : error}</FieldError>
        )}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isBusy} disabled={!name.trim() || invalid}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
