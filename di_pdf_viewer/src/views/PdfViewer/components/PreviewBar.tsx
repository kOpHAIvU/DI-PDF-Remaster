import { faClockRotateLeft } from '@fortawesome/free-solid-svg-icons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  Icon,
  Text,
} from '@vulh/dsys';
import { useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { formatDateTime } from '~/utils/date';

import { PreviewBarProps } from './types';

/**
 * Over the document while a History version is previewed (plan 7.5): what is shown, Back to current, and Restore
 * this version, which asks first.
 */
export function PreviewBar({ entry, savedBy, busy, onBack, onRestore }: PreviewBarProps) {
  const { t, i18n } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const date = formatDateTime(entry.to, i18n.language);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex justify-center px-3">
      <Card
        role="status"
        className="pointer-events-auto flex max-w-2xl flex-col gap-3 px-4 py-3 shadow-lg sm:flex-row sm:items-center"
      >
        <Icon icon={faClockRotateLeft} className="hidden text-muted-foreground sm:block" />
        <div className="min-w-0 flex-1">
          <Text size="sm" className="font-semibold">
            {t('viewer.history.viewing', { date })}
          </Text>
          <Text size="xs" variant="muted">
            {t('viewer.history.viewingHint', { name: savedBy })}
          </Text>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="ghost" size="sm" disabled={busy} onClick={onBack}>
            {t('viewer.history.backToCurrent')}
          </Button>
          <Button size="sm" disabled={busy} onClick={() => setConfirming(true)}>
            {t('viewer.history.restoreVersion')}
          </Button>
        </div>
      </Card>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('viewer.history.confirmTitle', { date })}</AlertDialogTitle>
            <AlertDialogDescription>{t('viewer.history.confirmBody')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('viewer.history.keepCurrent')}</AlertDialogCancel>
            <AlertDialogAction onClick={onRestore}>{t('viewer.history.confirmRestore')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
