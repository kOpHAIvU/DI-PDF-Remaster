import { toast } from '@vulh/dsys';
import { useCallback, useMemo, useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import type { PdfEngine, Point } from '~/lib/pdf-engine';

import { DELETE_UNDO_MS } from '../constants';

/**
 * What the menus, the sheet, the editor and the keys do to annotations. Every change goes through the engine, so it is
 * an undo step and is saved like any other edit.
 */
export function useAnnotationActions(engine: PdfEngine | null) {
  const { t } = useTranslation();
  // The app clipboard (spec 7.2): ids of copied annotations. Paste duplicates them, so they must still exist.
  const [clipboard, setClipboard] = useState<string[]>([]);
  const clipboardRef = useRef(clipboard);
  clipboardRef.current = clipboard;

  /** Deletes, then offers Undo for 5 s (spec 9.4). Undo is the same as Ctrl+Z. */
  const remove = useCallback(
    (ids: string[]) => {
      if (!engine || ids.length === 0) return;
      void engine.remove(ids).then(() =>
        toast(t('viewer.annotationDeleted'), {
          duration: DELETE_UNDO_MS,
          action: { label: t('viewer.undo'), onClick: () => engine.undo() },
        }),
      );
    },
    [engine, t],
  );

  const duplicate = useCallback((ids: string[]) => void engine?.duplicate(ids), [engine]);
  const copy = useCallback((ids: string[]) => setClipboard(ids), []);

  const canPaste = useCallback(() => !!engine && clipboardRef.current.some((id) => engine.get(id)), [engine]);
  const paste = useCallback(
    (at?: { page: number; point: Point }) => {
      if (!engine) return;
      const ids = clipboardRef.current.filter((id) => engine.get(id));
      if (ids.length > 0) void engine.duplicate(ids, at);
    },
    [engine],
  );

  const bringToFront = useCallback((id: string) => void engine?.reorder(id, 'front'), [engine]);
  const sendToBack = useCallback((id: string) => void engine?.reorder(id, 'back'), [engine]);
  const addTextAt = useCallback((page: number, point: Point) => void engine?.createText(page, point), [engine]);

  /** Copy text on a markup's menu (known issue 14): the document text under it. */
  const copyMarkupText = useCallback(
    async (id: string) => {
      if (!engine) return;
      const text = await engine.getTextOf(id);
      if (!text) {
        toast(t('viewer.menu.noMarkupText'));
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
        toast(t('viewer.menu.textCopied'));
      } catch (error) {
        console.warn('Copy text failed:', error);
      }
    },
    [engine, t],
  );

  const copyText = useCallback(async () => {
    if (!engine?.hasTextSelection()) return;
    try {
      await navigator.clipboard.writeText(await engine.getSelectedText());
    } catch (error) {
      console.warn('Copy text failed:', error);
    }
  }, [engine]);

  return useMemo(
    () => ({ remove, duplicate, copy, canPaste, paste, bringToFront, sendToBack, addTextAt, copyText, copyMarkupText }),
    [remove, duplicate, copy, canPaste, paste, bringToFront, sendToBack, addTextAt, copyText, copyMarkupText],
  );
}

export type AnnotationActions = ReturnType<typeof useAnnotationActions>;
