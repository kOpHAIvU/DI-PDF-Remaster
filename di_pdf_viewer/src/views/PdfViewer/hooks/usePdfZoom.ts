import { RefObject, useCallback, useEffect, useState } from 'react';

import type { FitMode, PdfEngine } from '~/lib/pdf-engine';

import { MAX_ZOOM, MIN_ZOOM, ZOOM_LEVELS } from '../constants';

const nextLevel = (current: number) => ZOOM_LEVELS.find((level) => level > current) ?? MAX_ZOOM;
const previousLevel = (current: number) => [...ZOOM_LEVELS].reverse().find((level) => level < current) ?? MIN_ZOOM;

/** Zoom state synced with the engine, fit width / fit page (spec 6.3), plus Ctrl+wheel and Ctrl +/- shortcuts. */
export function usePdfZoom(engine: PdfEngine | null, viewerRef: RefObject<HTMLElement | null>) {
  const [zoomLevel, setZoomLevel] = useState(100);
  const [fitMode, setFitModeState] = useState<FitMode | null>(null);

  // Keep state in step when the engine zooms on its own (pinch, fit on resize, …).
  useEffect(() => {
    if (!engine) return undefined;
    const sync = () => {
      setZoomLevel(engine.zoom.get());
      setFitModeState(engine.zoom.fitMode());
    };
    sync();
    return engine.on('zoom', sync);
  }, [engine]);

  // A fixed level leaves the fit mode.
  const setZoom = useCallback(
    (level: number) => engine?.zoom.set(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, level))),
    [engine],
  );
  const setFitMode = useCallback((mode: FitMode) => engine?.zoom.set(mode), [engine]);
  const zoomIn = useCallback(() => setZoom(nextLevel(zoomLevel)), [setZoom, zoomLevel]);
  const zoomOut = useCallback(() => setZoom(previousLevel(zoomLevel)), [setZoom, zoomLevel]);

  useEffect(() => {
    const viewerEl = viewerRef.current;

    // Block the browser's page zoom everywhere; zoom the document instead when over the viewer.
    const blockBrowserZoom = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (e.deltaY > 0) zoomOut();
      else zoomIn();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomOut();
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        zoomIn();
      }
    };

    window.addEventListener('wheel', blockBrowserZoom, { passive: false });
    viewerEl?.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('wheel', blockBrowserZoom);
      viewerEl?.removeEventListener('wheel', handleWheel, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [viewerRef, zoomIn, zoomOut]);

  return { zoomLevel, fitMode, setZoom, setFitMode, zoomIn, zoomOut };
}
