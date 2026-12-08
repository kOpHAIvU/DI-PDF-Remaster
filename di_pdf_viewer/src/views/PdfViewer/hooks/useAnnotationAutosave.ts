import { Core } from '@pdftron/webviewer';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '~/services/apiClient';
import { pdfService } from '~/services/pdfService';
import { updateXFDF } from '~/utils/indexedDB';

import { AUTOSAVE_INTERVAL_MS, SAVE_ERROR_STATUS } from '../constants';
import { SaveFailure, SaveStatusValue } from '../types';

const SAVED: SaveStatusValue = { state: 'saved', failure: null };

const failureOf = (error: unknown): SaveFailure => {
  if (error instanceof ApiError && error.status === SAVE_ERROR_STATUS.FORBIDDEN) return 'noAccess';
  if (error instanceof ApiError && error.status === SAVE_ERROR_STATUS.PAYLOAD_TOO_LARGE) return 'tooLarge';
  return 'network';
};

/**
 * Saves annotations to the API (and the IndexedDB cache) and reports the save status (spec 9.1, 9.2):
 * Saved → Unsaved after a local change → Saving → Saved, or Failed.
 * - Autosave runs every 10 s, only when something changed, and keeps retrying while Failed.
 *   A 403 (edit access revoked) stops it.
 * - Closing the tab warns while there is unsaved work, and hiding the page sends the pending save with `keepalive`.
 */
export function useAnnotationAutosave(
  pdfId: string | undefined,
  annotationManager: Core.AnnotationManager | null,
  enabled: boolean,
) {
  const [status, setStatus] = useState<SaveStatusValue>(SAVED);
  const dirty = useRef(false);
  const saving = useRef(false);
  const noAccess = useRef(false);

  const markDirty = useCallback(() => {
    dirty.current = true;
    // Saving and Failed say more than "Unsaved"; the save in flight or the retry picks the change up.
    setStatus((current) => (current.state === 'saved' ? { state: 'unsaved', failure: null } : current));
  }, []);

  const save = useCallback(
    async (options?: { keepalive?: boolean }) => {
      if (!pdfId || !annotationManager || !enabled || noAccess.current || saving.current) return;
      saving.current = true;
      setStatus({ state: 'saving', failure: null });
      try {
        const xfdf = await annotationManager.exportAnnotations();
        dirty.current = false;
        await Promise.all([updateXFDF(pdfId, xfdf), pdfService.saveAnnotations(pdfId, xfdf, options)]);
        // A change made while the request was in flight is still waiting for the next tick.
        setStatus(dirty.current ? { state: 'unsaved', failure: null } : SAVED);
      } catch (error) {
        dirty.current = true;
        const failure = failureOf(error);
        if (failure === 'noAccess') noAccess.current = true;
        setStatus({ state: 'failed', failure });
        console.error('Save annotations error:', error);
      } finally {
        saving.current = false;
      }
    },
    [pdfId, annotationManager, enabled],
  );

  useEffect(() => {
    if (!enabled) return undefined;
    const interval = setInterval(() => {
      if (dirty.current) void save();
    }, AUTOSAVE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [enabled, save]);

  // Spec 9.2: warn before closing with unsaved work, and try to send it when the page goes away.
  const hasPendingWork = status.state !== 'saved' && status.failure !== 'noAccess';
  useEffect(() => {
    if (!enabled || !hasPendingWork) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Browsers show their own text; older ones need returnValue set.
      event.returnValue = '';
    };
    const flush = () => {
      if (dirty.current) void save({ keepalive: true });
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushWhenHidden);
    };
  }, [enabled, hasPendingWork, save]);

  return { save, status, markDirty, hasPendingWork };
}
