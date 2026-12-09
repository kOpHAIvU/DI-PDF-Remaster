import { RefObject, useCallback, useEffect, useRef, useState } from 'react';

import type { PdfEngine } from '~/lib/pdf-engine';

import { LONG_PRESS_MS, LONG_PRESS_SLOP_PX } from '../constants';
import { MenuState, MenuTarget } from '../types';

/**
 * Right-click menus and the phone long-press sheet (spec 7.1, 7.5). Only a press over a page opens one; elsewhere the
 * browser keeps its own menu. Opening one leaves the drawing tool and closes the style editor (`onOpen`); scrolling or
 * zooming closes it.
 */
export function useViewerContextMenu({
  engine,
  containerRef,
  canEdit,
  selectQuietly,
  onOpen,
}: {
  engine: PdfEngine | null;
  containerRef: RefObject<HTMLElement | null>;
  canEdit: boolean;
  selectQuietly: (id: string) => void;
  onOpen: () => void;
}) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const close = useCallback(() => setMenu(null), []);
  const options = useRef({ canEdit, selectQuietly, onOpen });
  options.current = { canEdit, selectQuietly, onOpen };

  useEffect(() => engine?.on('viewport', close), [engine, close]);

  useEffect(() => {
    const element = containerRef.current;
    if (!engine || !element) return undefined;
    let press: { timer: number; x: number; y: number } | null = null;
    let longPressed = false;

    const targetAt = (x: number, y: number): MenuTarget | null => {
      const hit = engine.hitTest(x, y);
      if (!hit.page || !hit.point) return null;
      const annotation = hit.annotationId ? engine.get(hit.annotationId) : null;
      // View / Guest get the page menu on an annotation too (spec 7.1.5).
      if (annotation && options.current.canEdit) return { kind: 'annotation', annotation };
      return { kind: 'page', page: hit.page, point: hit.point };
    };

    const openAt = (x: number, y: number, sheet: boolean) => {
      const target = targetAt(x, y);
      if (!target) return false;
      options.current.onOpen();
      if (engine.getTool() !== 'select') engine.setTool('select');
      if (target.kind === 'annotation') options.current.selectQuietly(target.annotation.id);
      else engine.clearSelection();
      setMenu({ target, x, y, sheet });
      return true;
    };

    const handleContextMenu = (event: MouseEvent) => {
      // A touch long-press is handled below; don't let the browser's menu show over the sheet.
      if (press || longPressed) {
        event.preventDefault();
        return;
      }
      if (openAt(event.clientX, event.clientY, false)) event.preventDefault();
    };

    const cancelPress = () => {
      if (press) window.clearTimeout(press.timer);
      press = null;
    };
    const handlePointerDown = (event: PointerEvent) => {
      longPressed = false;
      if (event.pointerType !== 'touch') return;
      cancelPress();
      const { clientX: x, clientY: y } = event;
      press = {
        x,
        y,
        timer: window.setTimeout(() => {
          press = null;
          longPressed = openAt(x, y, true);
        }, LONG_PRESS_MS),
      };
    };
    const handlePointerMove = (event: PointerEvent) => {
      if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > LONG_PRESS_SLOP_PX) cancelPress();
    };

    element.addEventListener('contextmenu', handleContextMenu, { capture: true });
    element.addEventListener('pointerdown', handlePointerDown, { capture: true });
    element.addEventListener('pointermove', handlePointerMove, { capture: true });
    element.addEventListener('pointerup', cancelPress, { capture: true });
    element.addEventListener('pointercancel', cancelPress, { capture: true });
    return () => {
      cancelPress();
      element.removeEventListener('contextmenu', handleContextMenu, { capture: true });
      element.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      element.removeEventListener('pointermove', handlePointerMove, { capture: true });
      element.removeEventListener('pointerup', cancelPress, { capture: true });
      element.removeEventListener('pointercancel', cancelPress, { capture: true });
    };
  }, [engine, containerRef, close]);

  return { menu, close };
}
