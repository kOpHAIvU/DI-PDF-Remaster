import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { RevokeTokenDialogProps } from './types';

/** Asks before revoking, on top of the tokens dialog. Esc closes only this one. */
export function RevokeTokenDialog({ token, onCancel, onConfirm }: RevokeTokenDialogProps) {
  const { t } = useTranslation();

  return (
    <AlertDialog open={!!token} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('accessTokens.revokeTitle', { name: token?.name ?? '' })}</AlertDialogTitle>
          <AlertDialogDescription>{t('accessTokens.revokeDescription')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => token && onConfirm(token)}>
            {t('accessTokens.revoke')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
