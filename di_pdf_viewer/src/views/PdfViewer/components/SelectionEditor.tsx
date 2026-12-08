import { Card, Popover, PopoverAnchor, PopoverContent } from '@vulh/dsys';
import { useCallback, useEffect, useState } from 'react';

import { StyleForm, STYLE_VARIANT_BY_KIND } from '~/components/AnnotationStyle';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import type { ToolStyle } from '~/lib/pdf-engine';

import { SelectionEditorProps } from './types';

/**
 * Style editor for the selected annotation: beside it on larger screens, following it as the page scrolls or zooms,
 * and docked to the bottom edge on phones. Changes apply as they are made, each one an undo step.
 */
export function SelectionEditor({ engine, annotation }: SelectionEditorProps) {
  const { isMobile } = useBreakpoint();
  const [style, setStyle] = useState(annotation.style);
  const [rect, setRect] = useState<DOMRect | null>(() => engine.rectOf(annotation.id));

  useEffect(() => setStyle(annotation.style), [annotation]);

  const measure = useCallback(() => setRect(engine.rectOf(annotation.id)), [engine, annotation.id]);
  useEffect(() => {
    measure();
    return engine.on('viewport', measure);
  }, [engine, measure]);

  const variant = STYLE_VARIANT_BY_KIND[annotation.kind];
  if (!variant) return null;

  const handleChange = (patch: Partial<ToolStyle>) => {
    setStyle((current) => ({ ...current, ...patch }));
    void engine.update(annotation.id, patch).then(measure);
  };
  const form = (
    <StyleForm
      key={annotation.id}
      variant={variant}
      style={style}
      onChange={handleChange}
      onDelete={() => void engine.remove([annotation.id])}
    />
  );

  if (isMobile) {
    return <Card className="fixed inset-x-2 bottom-2 z-1001 max-h-[60vh] overflow-y-auto p-3 shadow-xl">{form}</Card>;
  }
  if (!rect) return null;

  return (
    <Popover open modal={false}>
      <PopoverAnchor asChild>
        <div
          aria-hidden
          className="pointer-events-none fixed"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        />
      </PopoverAnchor>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={12}
        collisionPadding={8}
        className="w-[280px] p-3"
        // The canvas keeps focus and keys; the selection, not a click outside, decides when this closes.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        {form}
      </PopoverContent>
    </Popover>
  );
}
