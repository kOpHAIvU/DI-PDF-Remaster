import { faPen } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
} from '@vulh/dsys';
import { FormEvent, useState } from 'react';

import { DialogIcon } from '~/components/DialogIcon';
import { useTranslation } from '~/hooks/useTranslation';

import { RenameFileDialogProps } from './types';

/** Owner-only rename. Submitting an empty or unchanged name just closes the dialog. */
export function RenameFileDialog({ row, isBusy, onCancel, onSubmit }: RenameFileDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={!!row} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogIcon icon={faPen} />
          <DialogTitle>{t('dashboard.rename.title')}</DialogTitle>
        </DialogHeader>
        {/* Keyed so the field starts from the current name each time the dialog opens for a row. */}
        {row && (
          <RenameForm
            key={row.fileId}
            initialName={row.fileName}
            isBusy={isBusy}
            onCancel={onCancel}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({
  initialName,
  isBusy,
  onCancel,
  onSubmit,
}: Pick<RenameFileDialogProps, 'isBusy' | 'onCancel' | 'onSubmit'> & { initialName: string }) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(name);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="rename-file">{t('dashboard.rename.label')}</FieldLabel>
        <Input
          id="rename-file"
          value={name}
          maxLength={255}
          autoFocus
          onFocus={(event) => event.target.select()}
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isBusy} disabled={!name.trim()}>
          {t('common.save')}
        </Button>
      </DialogFooter>
    </form>
  );
}
