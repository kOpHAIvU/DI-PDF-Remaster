import { RefObject, useEffect, useState } from 'react';

import type { PdfEngine, ToolId } from '~/lib/pdf-engine';

import { MARKUP_TOOL_IDS } from '../constants';

/**
 * Known issue 14: while a text markup tool is on, whether the page under the pointer has no text to mark, so the
 * status pill can say so. Checked once per page the pointer enters (the engine caches the answer).
 */
export function useNoTextHint(engine: PdfEngine | null, viewerRef: RefObject<HTMLElement | null>, tool: ToolId) {
  const [noText, setNoText] = useState(false);
  const active = MARKUP_TOOL_IDS.has(tool);

  useEffect(() => {
    const element = viewerRef.current;
    if (!engine || !element || !active) {
      setNoText(false);
      return undefined;
    }
    let page: number | undefined;
    let frame = 0;
    let cancelled = false;
    const check = (clientX: number, clientY: number) => {
      const next = engine.hitTest(clientX, clientY).page;
      if (next === page) return;
      page = next;
      if (next === undefined) return;
      void engine.pageHasText(next).then((has) => !cancelled && page === next && setNoText(!has));
    };
    const handleMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => check(event.clientX, event.clientY));
    };
    element.addEventListener('pointermove', handleMove);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      element.removeEventListener('pointermove', handleMove);
    };
  }, [engine, viewerRef, active]);

  return active && noText;
}
