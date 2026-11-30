import { WebViewerInstance } from '@pdftron/webviewer';
import { RefObject, useCallback, useEffect, useState } from 'react';

export const ZOOM_LEVELS = [50, 75, 90, 100, 125, 150, 200];
export const MIN_ZOOM = ZOOM_LEVELS[0];
export const MAX_ZOOM = ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
const DEFAULT_ZOOM = 100;

const nextLevel = (current: number) => ZOOM_LEVELS.find((level) => level > current) ?? MAX_ZOOM;
const previousLevel = (current: number) => [...ZOOM_LEVELS].reverse().find((level) => level < current) ?? MIN_ZOOM;

/** Zoom state synced with WebViewer, plus Ctrl+wheel and Ctrl +/- shortcuts. */
export function usePdfZoom(
  instance: WebViewerInstance | null,
  isDocumentLoaded: boolean,
  viewerRef: RefObject<HTMLElement | null>,
) {
  const [zoomLevel, setZoomLevel] = useState(DEFAULT_ZOOM);

  const setZoom = useCallback(
    (level: number) => {
      if (!instance || !isDocumentLoaded) return;
      const bounded = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, level));
      setZoomLevel(bounded);
      instance.UI.setZoomLevel(`${bounded}%`);
    },
    [instance, isDocumentLoaded],
  );

  const zoomIn = useCallback(() => setZoom(nextLevel(zoomLevel)), [setZoom, zoomLevel]);
  const zoomOut = useCallback(() => setZoom(previousLevel(zoomLevel)), [setZoom, zoomLevel]);

  // Apply the default zoom once the document is ready.
  useEffect(() => {
    if (instance && isDocumentLoaded) instance.UI.setZoomLevel(`${DEFAULT_ZOOM}%`);
  }, [instance, isDocumentLoaded]);

  // Keep state in sync when WebViewer zooms on its own (pinch, fit, …).
  useEffect(() => {
    if (!instance) return undefined;
    const { documentViewer } = instance.Core;
    const onZoomUpdated = () => setZoomLevel(Math.round(documentViewer.getZoomLevel() * 100));
    documentViewer.addEventListener('zoomUpdated', onZoomUpdated);
    return () => documentViewer.removeEventListener('zoomUpdated', onZoomUpdated);
  }, [instance]);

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
      if (!e.ctrlKey) return;
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomOut();
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        zoomIn();
      }
    };

    window.addEventListener('wheel', blockBrowserZoom, { passive: false });
    viewerEl?.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('wheel', blockBrowserZoom);
      viewerEl?.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [viewerRef, zoomIn, zoomOut]);

  return { zoomLevel, setZoom, zoomIn, zoomOut };
}
