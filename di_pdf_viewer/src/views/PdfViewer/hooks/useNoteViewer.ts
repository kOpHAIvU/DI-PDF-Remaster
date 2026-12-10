import { RefObject, useEffect, useState } from 'react';

import type { AnnotationInfo, PdfEngine } from '~/lib/pdf-engine';

/** View / Guest: clicking a note icon opens it read-only (spec 11.6). Editors open notes by selecting them. */
export function useNoteViewer(engine: PdfEngine | null, containerRef: RefObject<HTMLElement | null>, canEdit: boolean) {
  const [note, setNote] = useState<AnnotationInfo | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!engine || !element || canEdit) return undefined;
    const onClick = (event: MouseEvent) => {
      const { annotationId } = engine.hitTest(event.clientX, event.clientY);
      const found = annotationId ? engine.get(annotationId) : null;
      setNote(found?.kind === 'note' ? found : null);
    };
    element.addEventListener('click', onClick);
    return () => element.removeEventListener('click', onClick);
  }, [engine, containerRef, canEdit]);

  return { note, open: setNote, close: () => setNote(null) };
}
