import { toast } from '@vulh/dsys';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import type { PdfEngine } from '~/lib/pdf-engine';
import { annotationService } from '~/services/annotationService';
import { HistoryChange, HistoryEntry, RestoreTarget } from '~/services/types';
import { formatDateTime } from '~/utils/date';

import { AnnotationSync } from '../annotationSync';
import { RESTORE_UNDO_MS } from '../constants';

/**
 * Previewing a History entry and restoring (plan 7.4, 7.5). While previewing, the engine shows that version
 * read-only, pending edits are saved first, and collaborators' changes wait until the preview ends. A restore is saved
 * on the server and comes back to every open copy over the socket, this one included; its toast offers Undo, which
 * restores the version that was current before it.
 */
export function useHistoryPreview({
  engine,
  sync,
  pdfId,
  shared,
  flush,
  entries,
}: {
  engine: PdfEngine | null;
  sync: AnnotationSync | null;
  pdfId: string | undefined;
  shared: string | null;
  /** Saves pending edits before the document is swapped for a preview. */
  flush: () => Promise<void>;
  entries: HistoryEntry[];
}) {
  const { t, i18n } = useTranslation();
  const [entry, setEntry] = useState<HistoryEntry | null>(null);
  const [busy, setBusy] = useState(false);
  // Annotations on the document when the preview began: a deleted one that isn't among them can be restored.
  const [liveIds, setLiveIds] = useState<ReadonlySet<string>>(new Set());
  const previewingRef = useRef(false);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  const end = useCallback(async () => {
    if (!engine || !sync || !previewingRef.current) return;
    previewingRef.current = false;
    setEntry(null);
    await engine.endPreview();
    await sync.release();
  }, [engine, sync]);

  const preview = useCallback(
    async (next: HistoryEntry) => {
      if (!engine || !sync || !pdfId) return;
      // The newest entry is what the document already shows.
      if (next.id === entriesRef.current[0]?.id) {
        await end();
        return;
      }
      setBusy(true);
      try {
        if (!previewingRef.current) {
          await flush();
          setLiveIds(new Set(engine.list().map((item) => item.id)));
          sync.hold();
        }
        const rows = await annotationService.getHistoryState(pdfId, next.id, shared);
        previewingRef.current = true;
        await engine.preview(rows, (hash) => annotationService.getResource(pdfId, hash, shared));
        setEntry(next);
      } catch (error) {
        console.warn('Previewing a version failed:', error);
        toast.error(t('viewer.history.previewFailed'));
        if (!previewingRef.current) await sync.release();
      } finally {
        setBusy(false);
      }
    },
    [engine, sync, pdfId, shared, flush, end, t],
  );

  const restore = useCallback(
    async (target: RestoreTarget, message: string) => {
      if (!pdfId) return;
      const previous = entriesRef.current[0]?.id;
      setBusy(true);
      try {
        await annotationService.restoreHistory(pdfId, target, shared);
        await end();
        toast(message, {
          duration: RESTORE_UNDO_MS,
          action: previous
            ? {
                label: t('viewer.undo'),
                onClick: () =>
                  void annotationService
                    .restoreHistory(pdfId, { entryId: previous }, shared)
                    .catch(() => toast.error(t('viewer.history.restoreFailed'))),
              }
            : undefined,
        });
      } catch (error) {
        console.warn('Restoring failed:', error);
        toast.error(t('viewer.history.restoreFailed'));
      } finally {
        setBusy(false);
      }
    },
    [pdfId, shared, end, t],
  );

  const restoreVersion = useCallback(() => {
    if (!entry) return Promise.resolve();
    return restore(
      { entryId: entry.id },
      t('viewer.history.restored', { date: formatDateTime(entry.to, i18n.language) }),
    );
  }, [entry, restore, t, i18n.language]);

  const restoreOne = useCallback(
    (change: HistoryChange) => restore({ revisionId: change.revisionId }, t('viewer.history.restoredOne')),
    [restore, t],
  );

  // Esc goes back to the current version.
  useEffect(() => {
    if (!entry) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void end();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, end]);

  // Leaving the page (or the engine going away) mid-preview must not keep collaborators' changes queued.
  useEffect(
    () => () => {
      if (previewingRef.current) void sync?.release();
    },
    [sync],
  );

  return { entry, busy, liveIds, preview, end, restoreVersion, restoreOne };
}

export type HistoryPreview = ReturnType<typeof useHistoryPreview>;
