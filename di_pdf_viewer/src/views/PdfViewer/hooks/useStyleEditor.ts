import { useCallback, useEffect, useRef, useState } from 'react';

import type { AnnotationInfo, PdfEngine } from '~/lib/pdf-engine';

import { CREATED_SELECT_WINDOW_MS } from '../constants';

/**
 * Which annotation the style editor is open for (spec 8.1): it opens when the user selects one annotation, or from
 * "Edit style…" (a note: its popover, also right after it is placed); not when the engine selects a new annotation right after it is drawn, and not when a right-click
 * selects one for its menu (`selectQuietly`).
 */
export function useStyleEditor(engine: PdfEngine | null, selection: AnnotationInfo[]) {
  const [editorId, setEditorId] = useState<string | null>(null);
  const createdAt = useRef(new Map<string, number>());
  const quiet = useRef(false);
  const openOnSelect = useRef<string | null>(null);

  useEffect(() => {
    if (!engine) return undefined;
    return engine.on('change', (change) => {
      if (change.type !== 'upsert' || !change.created) return;
      createdAt.current.set(change.id, Date.now());
      // A new note opens straight away, to be written (spec 11.6).
      if (engine.get(change.id)?.kind !== 'note') return;
      openOnSelect.current = change.id;
      if (engine.getSelection().some((item) => item.id === change.id)) setEditorId(change.id);
      else engine.select([change.id]);
    });
  }, [engine]);

  useEffect(() => {
    const only = selection.length === 1 ? selection[0] : null;
    if (!only) {
      setEditorId(null);
      return;
    }
    if (openOnSelect.current === only.id) {
      openOnSelect.current = null;
      quiet.current = false;
      setEditorId(only.id);
      return;
    }
    const created = createdAt.current.get(only.id);
    createdAt.current.delete(only.id);
    if (quiet.current || (created && Date.now() - created < CREATED_SELECT_WINDOW_MS)) {
      quiet.current = false;
      setEditorId(null);
      return;
    }
    setEditorId(only.id);
  }, [selection]);

  /** Selects without opening the editor (a menu is about to show). */
  const selectQuietly = useCallback(
    (id: string) => {
      if (!engine) return;
      if (engine.getSelection().some((item) => item.id === id)) return;
      quiet.current = true;
      engine.select([id]);
    },
    [engine],
  );

  const open = useCallback(
    (id: string) => {
      if (!engine) return;
      if (!engine.getSelection().some((item) => item.id === id)) {
        quiet.current = true;
        engine.select([id]);
      }
      setEditorId(id);
    },
    [engine],
  );

  /** Closes and deselects; focus goes back to the document (spec 8.2). */
  const close = useCallback(() => {
    setEditorId(null);
    engine?.clearSelection();
  }, [engine]);

  const hide = useCallback(() => setEditorId(null), []);

  return { editorId, open, close, hide, selectQuietly };
}
