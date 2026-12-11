import { useEffect, useState } from 'react';

import { PreviewOutlinesProps } from './types';

/**
 * Outlines what a previewed History entry added or changed (plan 7.5), in success colour, measured from the engine
 * and re-measured when the view scrolls or zooms. Purely visual: it lets clicks through.
 */
export function PreviewOutlines({ engine, ids }: PreviewOutlinesProps) {
  const [rects, setRects] = useState<{ id: string; rect: DOMRect }[]>([]);

  useEffect(() => {
    const measure = () =>
      setRects(
        ids.flatMap((id) => {
          const rect = engine.rectOf(id);
          return rect ? [{ id, rect }] : [];
        }),
      );
    measure();
    const offViewport = engine.on('viewport', measure);
    const offAnnotations = engine.on('annotations', measure);
    return () => {
      offViewport();
      offAnnotations();
    };
  }, [engine, ids]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20">
      {rects.map(({ id, rect }) => (
        <div
          key={id}
          className="absolute rounded-sm border-2 border-success"
          style={{ left: rect.left - 3, top: rect.top - 3, width: rect.width + 6, height: rect.height + 6 }}
        />
      ))}
    </div>
  );
}
