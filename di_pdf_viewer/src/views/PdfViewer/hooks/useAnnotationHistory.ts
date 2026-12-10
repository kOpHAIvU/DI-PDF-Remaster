import { useCallback, useEffect, useRef, useState } from 'react';

import { annotationService } from '~/services/annotationService';
import { HistoryEntry } from '~/services/types';

/**
 * The History tab's timeline (plan 7.5): loaded when the tab is shown, paged with Load more, and reloaded when the
 * server says the history grew (`history:changed`, after anyone's save or restore). `stale()` is that signal.
 */
export function useAnnotationHistory(pdfId: string | undefined, shared: string | null, enabled: boolean) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const staleRef = useRef(true);
  const requestRef = useRef(0);

  const load = useCallback(
    async (cursor: string | null) => {
      if (!pdfId) return;
      const request = ++requestRef.current;
      setLoading(true);
      setFailed(false);
      try {
        const page = await annotationService.getHistory(pdfId, { cursor, shared });
        if (request !== requestRef.current) return;
        setEntries((previous) => (cursor ? [...previous, ...page.entries] : page.entries));
        setNextCursor(page.nextCursor);
        setLoaded(true);
        staleRef.current = false;
      } catch (error) {
        if (request !== requestRef.current) return;
        console.warn('Loading the history failed:', error);
        setFailed(true);
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    },
    [pdfId, shared],
  );

  const reload = useCallback(() => load(null), [load]);
  const loadMore = useCallback(() => (nextCursor ? load(nextCursor) : Promise.resolve()), [load, nextCursor]);

  useEffect(() => {
    if (enabled && staleRef.current) void reload();
  }, [enabled, reload]);

  /** The history grew: reload now if the tab shows, otherwise the next time it does. */
  const stale = useCallback(() => {
    staleRef.current = true;
    if (enabled) void reload();
  }, [enabled, reload]);

  return { entries, nextCursor, loading, failed, loaded, reload, loadMore, stale };
}

export type AnnotationHistory = ReturnType<typeof useAnnotationHistory>;
