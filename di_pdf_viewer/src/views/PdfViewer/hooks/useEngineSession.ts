import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { AnnotationInfo, PdfEngine, StoredAnnotation } from '~/lib/pdf-engine';

import { createAnnotationSync } from '../annotationSync';
import { SaveChanges } from '../types';

/**
 * One open document's engine session: puts the saved annotations on it, records the user's changes for the next save
 * (`onChange` marks the save status Unsaved) and follows the selection.
 */
export function useEngineSession(
  engine: PdfEngine | null,
  pdfId: string | undefined,
  shared: string | null,
  initialAnnotations: StoredAnnotation[],
  onChange: () => void,
) {
  const [selection, setSelection] = useState<AnnotationInfo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const sync = useMemo(
    () => (engine && pdfId ? createAnnotationSync(pdfId, shared, engine) : null),
    [engine, pdfId, shared],
  );

  // The rows of the first load only: later changes arrive over the socket.
  const initialRef = useRef(initialAnnotations);
  useEffect(() => {
    if (!sync) return undefined;
    let cancelled = false;
    setLoaded(false);
    sync
      .load(initialRef.current)
      .catch((error: unknown) => console.error('Loading annotations failed:', error))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [sync]);

  useEffect(() => {
    if (!engine || !sync) return undefined;
    const offChange = engine.on('change', (change) => {
      sync.track(change);
      onChangeRef.current();
    });
    const offSelection = engine.on('selection', setSelection);
    return () => {
      offChange();
      offSelection();
    };
  }, [engine, sync]);

  const saveChanges = useCallback<SaveChanges>((options) => sync?.save(options) ?? Promise.resolve(), [sync]);

  return { sync, loaded, selection, saveChanges: sync ? saveChanges : null };
}
