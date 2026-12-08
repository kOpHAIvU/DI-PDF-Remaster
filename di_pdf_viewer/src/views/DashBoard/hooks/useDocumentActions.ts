import { toast } from '@vulh/dsys';
import { useCallback, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { documentService } from '~/services/documentService';
import { pdfService } from '~/services/pdfService';
import { PdfData, RecentDocument } from '~/services/types';

/**
 * Share / rename / delete / remove-from-list for a Recent row, with the dialog state they need.
 * `onChanged` runs after any change succeeds (the Dashboard reloads its list and storage there).
 */
export function useDocumentActions(onChanged: () => void) {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState<RecentDocument | null>(null);
  const [deleting, setDeleting] = useState<RecentDocument | null>(null);
  const [sharing, setSharing] = useState<PdfData | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const run = useCallback(
    async (action: () => Promise<void>, successKey: string, failedKey: string) => {
      setIsBusy(true);
      try {
        await action();
        toast.success(t(successKey));
        onChanged();
        return true;
      } catch (error) {
        console.error(`${failedKey}:`, error);
        toast.error(t(failedKey));
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [t, onChanged],
  );

  const rename = useCallback(
    async (fileName: string) => {
      if (!renaming) return;
      const trimmed = fileName.trim();
      if (!trimmed || trimmed === renaming.fileName) {
        setRenaming(null);
        return;
      }
      const ok = await run(
        () => pdfService.renameFile(renaming.fileId, trimmed),
        'dashboard.rename.success',
        'dashboard.rename.failed',
      );
      if (ok) setRenaming(null);
    },
    [renaming, run],
  );

  const confirmDelete = useCallback(async () => {
    if (!deleting) return;
    const ok = await run(
      () => pdfService.deleteFile(deleting.fileId),
      'dashboard.delete.success',
      'dashboard.delete.failed',
    );
    if (ok) setDeleting(null);
  }, [deleting, run]);

  const removeFromRecent = useCallback(
    (row: RecentDocument) =>
      void run(
        () => documentService.removeFromRecent(row.fileId),
        'dashboard.removeFromRecent.success',
        'dashboard.removeFromRecent.failed',
      ),
    [run],
  );

  /** Owner only. Loads the sharing settings, then the Dashboard opens the share dialog. */
  const startShare = useCallback(
    async (row: RecentDocument) => {
      try {
        setSharing(await pdfService.getSharing(row.fileId));
      } catch (error) {
        console.error('dashboard.actions.shareFailed:', error);
        toast.error(t('dashboard.actions.shareFailed'));
      }
    },
    [t],
  );

  /** Visibility changes are saved as soon as they're picked, so reload the list whenever the dialog closes. */
  const closeShare = useCallback(() => {
    setSharing(null);
    onChanged();
  }, [onChanged]);

  return {
    isBusy,
    sharing,
    startShare: (row: RecentDocument) => void startShare(row),
    closeShare,
    renaming,
    startRename: setRenaming,
    cancelRename: () => setRenaming(null),
    rename,
    deleting,
    startDelete: setDeleting,
    cancelDelete: () => setDeleting(null),
    confirmDelete,
    removeFromRecent,
  };
}
