import { faKey } from '@fortawesome/free-solid-svg-icons';
import { Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, toast } from '@vulh/dsys';
import { FormEvent, useState } from 'react';

import { FormField } from '~/components/AuthForm';
import { DialogIcon } from '~/components/DialogIcon';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { authService } from '~/services/authService';
import { PASSWORD_ERROR } from '~/services/constants';
import { getPasswordError } from '~/utils/validation';

import { EMPTY_FORM } from './constants';
import { ChangePasswordDialogProps, ChangePasswordErrors, ChangePasswordForm } from './types';

/** Change password for a signed-in email/password account (opened from the header's user menu). */
export function ChangePasswordDialog({ open, onClose }: ChangePasswordDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogIcon icon={faKey} />
          <DialogTitle>{t('changePassword.title')}</DialogTitle>
        </DialogHeader>
        {/* Mounted only while open, so the fields start empty every time. */}
        {open && <ChangePasswordFields onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ChangePasswordFields({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<ChangePasswordForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<ChangePasswordErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const update = (field: keyof ChangePasswordForm) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: ChangePasswordErrors = {
      current: form.current ? null : 'validation.required',
      next: getPasswordError(form.next),
      confirm: form.confirm === form.next ? null : 'validation.passwordMismatch',
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setIsSaving(true);
    try {
      await authService.changePassword(form.current, form.next);
      toast.success(t('changePassword.success'));
      onDone();
    } catch (error) {
      if (error instanceof ApiError && error.message === PASSWORD_ERROR.WRONG_CURRENT) {
        setErrors({ current: 'changePassword.wrongCurrent' });
      } else if (error instanceof ApiError && error.message === PASSWORD_ERROR.SAME) {
        setErrors({ next: 'changePassword.samePassword' });
      } else {
        console.error('Change password error:', error);
        toast.error(t('changePassword.failed'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const errorFor = (field: keyof ChangePasswordForm) => {
    const key = errors[field];
    return key ? t(key) : null;
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => void handleSubmit(e)} noValidate>
      <FormField
        id="current-password"
        label={t('changePassword.current')}
        autoComplete="current-password"
        isPassword
        value={form.current}
        onChange={update('current')}
        error={errorFor('current')}
      />
      <FormField
        id="new-password"
        label={t('changePassword.new')}
        autoComplete="new-password"
        isPassword
        value={form.next}
        onChange={update('next')}
        error={errorFor('next')}
      />
      <FormField
        id="confirm-new-password"
        label={t('changePassword.confirm')}
        autoComplete="new-password"
        isPassword
        value={form.confirm}
        onChange={update('confirm')}
        error={errorFor('confirm')}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={isSaving}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={isSaving}>
          {t('common.save')}
        </Button>
      </DialogFooter>
    </form>
  );
}
