import { useEffect, useRef } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { SignaturePadProps } from './types';

/**
 * The Draw tab's pad (spec 11.7): white, 160 px tall, with a baseline. Strokes go on a transparent canvas, so the
 * placed signature has no background. `onDrawn` reports whether anything is drawn.
 */
export function SignaturePad({ canvasRef, ink, onDrawn }: SignaturePadProps) {
  const { t } = useTranslation();
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    canvas.getContext('2d')?.scale(ratio, ratio);
  }, [canvasRef]);

  const pointOf = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const draw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const context = event.currentTarget.getContext('2d');
    const from = last.current;
    if (!context || !from) return;
    const to = pointOf(event);
    context.strokeStyle = ink;
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    last.current = to;
    onDrawn(true);
  };

  return (
    <div className="relative h-40 rounded-md border bg-white">
      <div aria-hidden className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-neutral-400" />
      <span className="pointer-events-none absolute bottom-3 left-6 text-xs text-neutral-500">
        {t('signature.baseline')}
      </span>
      <canvas
        ref={canvasRef}
        aria-label={t('signature.tabs.draw')}
        className="absolute inset-0 size-full touch-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          // Start half a pixel back, so a tap leaves a dot.
          const start = pointOf(event);
          last.current = { x: start.x - 0.5, y: start.y };
          draw(event);
        }}
        onPointerMove={draw}
        onPointerUp={() => {
          last.current = null;
        }}
      />
    </div>
  );
}
