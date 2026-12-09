import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  buttonVariants,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { RestrictDialogProps } from './types';

/** Asks before turning sharing off, which removes every invited person and both links (spec 6.6, file-roles B4). */
export function RestrictDialog({ open, peopleCount, onCancel, onConfirm }: RestrictDialogProps) {
  const { t } = useTranslation();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent className="sm:max-w-[440px]">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('sharing.restrict.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {peopleCount > 0
              ? t('sharing.restrict.description', { count: peopleCount })
              : t('sharing.restrict.descriptionNoPeople')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel autoFocus>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: 'destructive' })} onClick={onConfirm}>
            {t('sharing.restrict.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
