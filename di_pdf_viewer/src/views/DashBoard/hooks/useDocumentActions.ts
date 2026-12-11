import { toast } from '@vulh/dsys';
import { useCallback, useState } from 'react';

import { ShareFilePreview } from '~/components/ShareDialog/types';
import { useTranslation } from '~/hooks/useTranslation';
import { documentService } from '~/services/documentService';
import { pdfService } from '~/services/pdfService';
import { PdfData, LibraryItem } from '~/services/types';

import { BulkToastKeys } from './types';

/**
 * Share / rename / remove-from-list for one row or several (moving and Trash are in `LibraryContext`), with the dialog state they need.
 * `onChanged` runs after any change succeeds (the Dashboard reloads its list and storage there).
 */
export function useDocumentActions(onChanged: () => void) {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState<LibraryItem | null>(null);
  const [sharing, setSharing] = useState<{ file: PdfData; preview: ShareFilePreview } | null>(null);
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

  /**
   * Runs `action` for every row in parallel (each request is still checked by the server) and reports one toast:
   * all done, some done, or none. The list reloads whenever anything changed.
   */
  const runMany = useCallback(
    async (rows: LibraryItem[], action: (fileId: string) => Promise<void>, keys: BulkToastKeys) => {
      if (rows.length === 1) return run(() => action(rows[0].fileId), keys.one, keys.failed);

      setIsBusy(true);
      try {
        const results = await Promise.allSettled(rows.map((row) => action(row.fileId)));
        const done = results.filter((result) => result.status === 'fulfilled').length;
        results
          .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
          .forEach((result) => console.error(`${keys.failed}:`, result.reason));

        if (done === rows.length) toast.success(t(keys.many, { count: done }));
        else if (done > 0) toast.error(t(keys.partial, { done, count: rows.length }));
        else toast.error(t(keys.failed));

        if (done > 0) onChanged();
        return done === rows.length;
      } finally {
        setIsBusy(false);
      }
    },
    [run, t, onChanged],
  );

  const removeManyFromRecent = useCallback(
    (rows: LibraryItem[]) =>
      void runMany(rows, documentService.removeFromRecent, {
        one: 'dashboard.removeFromRecent.success',
        many: 'dashboard.removeFromRecent.successMany',
        partial: 'dashboard.removeFromRecent.partial',
        failed: 'dashboard.removeFromRecent.failed',
      }),
    [runMany],
  );

  /** Owner only. Loads the sharing settings, then the Dashboard opens the share dialog. */
  const startShare = useCallback(
    async (row: LibraryItem) => {
      try {
        setSharing({ file: await pdfService.getSharing(row.fileId), preview: { thumbnailUrl: row.thumbnailUrl } });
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
    startShare: (row: LibraryItem) => void startShare(row),
    closeShare,
    renaming,
    startRename: setRenaming,
    cancelRename: () => setRenaming(null),
    rename,
    removeFromRecent: (row: LibraryItem) => removeManyFromRecent([row]),
    removeManyFromRecent,
  };
}
