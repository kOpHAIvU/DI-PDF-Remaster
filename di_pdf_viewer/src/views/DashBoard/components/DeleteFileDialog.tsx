import { faTrash } from '@fortawesome/free-solid-svg-icons';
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

import { DialogIcon } from '~/components/DialogIcon';
import { useTranslation } from '~/hooks/useTranslation';

import { DeleteFileDialogProps } from './types';

/**
 * Confirms an owner's delete of one file or several. Stays open (busy) until the requests finish, and closes only
 * when all of them succeeded.
 */
export function DeleteFileDialog({ rows, isBusy, onCancel, onConfirm }: DeleteFileDialogProps) {
  const { t } = useTranslation();
  const isMany = rows.length > 1;

  return (
    <AlertDialog open={rows.length > 0} onOpenChange={(open) => !open && !isBusy && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <DialogIcon icon={faTrash} tone="destructive" />
          <AlertDialogTitle>
            {isMany ? t('dashboard.delete.titleMany', { count: rows.length }) : t('dashboard.delete.title')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isMany
              ? t('dashboard.delete.descriptionMany')
              : t('dashboard.delete.description', { name: rows[0]?.fileName })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {isMany && (
          <ul className="max-h-40 list-disc overflow-y-auto pl-5 text-sm text-muted-foreground">
            {rows.map((row) => (
              <li key={row.fileId} className="truncate">
                {row.fileName}
              </li>
            ))}
          </ul>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isBusy}>{t('common.cancel')}</AlertDialogCancel>
          {/* A plain button, not AlertDialogAction, so the dialog doesn't close before the requests end. */}
          <Button variant="destructive" loading={isBusy} onClick={onConfirm}>
            {isMany ? t('dashboard.selection.delete', { count: rows.length }) : t('dashboard.actions.delete')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
