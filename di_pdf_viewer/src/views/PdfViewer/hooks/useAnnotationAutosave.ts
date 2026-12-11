import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '~/services/apiClient';

import { AUTOSAVE_INTERVAL_MS, SAVE_ERROR_STATUS } from '../constants';
import { SaveChanges, SaveFailure, SaveStatusValue } from '../types';

const SAVED: SaveStatusValue = { state: 'saved', failure: null };

const failureOf = (error: unknown): SaveFailure => {
  if (error instanceof ApiError && error.status === SAVE_ERROR_STATUS.FORBIDDEN) return 'noAccess';
  if (error instanceof ApiError && error.status === SAVE_ERROR_STATUS.PAYLOAD_TOO_LARGE) return 'tooLarge';
  return 'network';
};

/**
 * Saves annotation changes with `saveChanges` (per-annotation batches, see `annotationSync.ts`) and reports the save status (spec 9.1, 9.2):
 * Saved → Unsaved after a local change → Saving → Saved, or Failed.
 * - Autosave runs every 10 s, only when something changed, and keeps retrying while Failed.
 *   A 403 (edit access revoked) stops it.
 * - Closing the tab warns while there is unsaved work, and hiding the page sends the pending save with `keepalive`.
 * - `onSaved` runs after each successful save (the first-visit checklist's "Mark up a page" step listens to it).
 */
export function useAnnotationAutosave(saveChanges: SaveChanges | null, enabled: boolean, onSaved?: () => void) {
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
      if (!saveChanges || !enabled || noAccess.current || saving.current) return;
      saving.current = true;
      setStatus({ state: 'saving', failure: null });
      try {
        dirty.current = false;
        await saveChanges(options);
        // A change made while the request was in flight is still waiting for the next tick.
        setStatus(dirty.current ? { state: 'unsaved', failure: null } : SAVED);
        onSaved?.();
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
    [saveChanges, enabled, onSaved],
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
