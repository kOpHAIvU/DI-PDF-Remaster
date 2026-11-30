import { Core } from '@pdftron/webviewer';
import { useCallback, useEffect, useRef, useState } from 'react';

import { pdfService } from '~/services/pdfService';
import { updateXFDF } from '~/utils/indexedDB';

const AUTOSAVE_INTERVAL_MS = 10_000;

/**
 * Saves annotations to the API (and the IndexedDB cache).
 * Autosave runs every 10s but only when something changed since the last save
 * (the old version re-posted unchanged annotations every 10s).
 */
export function useAnnotationAutosave(
  pdfId: string | undefined,
  annotationManager: Core.AnnotationManager | null,
  enabled: boolean,
) {
  const [isSaving, setIsSaving] = useState(false);
  const dirty = useRef(false);

  const markDirty = useCallback(() => {
    dirty.current = true;
  }, []);

  const save = useCallback(async () => {
    if (!pdfId || !annotationManager || !enabled) return;
    setIsSaving(true);
    try {
      const xfdf = await annotationManager.exportAnnotations();
      dirty.current = false;
      await Promise.all([updateXFDF(pdfId, xfdf), pdfService.saveAnnotations(pdfId, xfdf)]);
    } catch (error) {
      dirty.current = true;
      console.error('Save annotations error:', error);
    } finally {
      setIsSaving(false);
    }
  }, [pdfId, annotationManager, enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const interval = setInterval(() => {
      if (dirty.current) void save();
    }, AUTOSAVE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [enabled, save]);

  return { save, isSaving, markDirty };
}
