import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { DeleteFileDialogProps } from './types';

/** Confirms an owner's delete. Stays open (busy) until the request finishes, and closes only when it succeeded. */
export function DeleteFileDialog({ row, isBusy, onCancel, onConfirm }: DeleteFileDialogProps) {
  const { t } = useTranslation();

  return (
    <AlertDialog open={!!row} onOpenChange={(open) => !open && !isBusy && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('dashboard.delete.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('dashboard.delete.description', { name: row?.fileName })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isBusy}>{t('common.cancel')}</AlertDialogCancel>
          {/* A plain button, not AlertDialogAction, so the dialog doesn't close before the request ends. */}
          <Button variant="destructive" loading={isBusy} onClick={onConfirm}>
            {t('dashboard.actions.delete')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
