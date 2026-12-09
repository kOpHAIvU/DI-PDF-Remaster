import { RefObject, useEffect } from 'react';

import type { PdfEngine } from '~/lib/pdf-engine';

/**
 * The eraser (spec 11.5): while it is on, pressing and dragging over the document deletes each ink stroke the
 * pointer crosses. Pointer events are caught before the engine sees them, so nothing is selected or moved.
 */
export function useEraser(engine: PdfEngine | null, containerRef: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const element = containerRef.current;
    if (!engine || !element || !active) return undefined;
    let pressed = false;
    let busy = false;

    const erase = (event: PointerEvent) => {
      if (busy) return;
      busy = true;
      void engine.eraseAt(event.clientX, event.clientY).finally(() => {
        busy = false;
      });
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      event.preventDefault();
      pressed = true;
      erase(event);
    };
    const onMove = (event: PointerEvent) => {
      if (!pressed) return;
      event.stopPropagation();
      erase(event);
    };
    const onUp = () => {
      pressed = false;
    };

    element.style.cursor = 'cell';
    element.addEventListener('pointerdown', onDown, true);
    element.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp);
    return () => {
      element.style.cursor = '';
      element.removeEventListener('pointerdown', onDown, true);
      element.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp);
    };
  }, [engine, containerRef, active]);
}
