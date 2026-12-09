import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { Button, Card, Heading, Icon, Popover, PopoverAnchor, PopoverContent } from '@vulh/dsys';
import { useCallback, useEffect, useState } from 'react';

import { StyleForm, STYLE_VARIANT_BY_KIND } from '~/components/AnnotationStyle';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import type { ToolStyle } from '~/lib/pdf-engine';

import { KIND_LABEL_KEYS } from '../constants';
import { SelectionEditorProps } from './types';

/**
 * Style editor for the selected annotation (spec 8): below it on larger screens (flipping above when there is no
 * room), following it as the page scrolls or zooms, and docked to the bottom edge on phones. Changes apply as they
 * are made, each one an undo step. The close button and Esc close it and deselect.
 */
export function SelectionEditor({ engine, annotation, onClose, onDelete }: SelectionEditorProps) {
  const { t } = useTranslation();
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

  const content = (
    <>
      <div className="mb-1 flex items-center justify-between gap-2">
        <Heading level={2} size="xs">
          {t(KIND_LABEL_KEYS[annotation.kind])}
        </Heading>
        <Button variant="ghost" size="icon-sm" aria-label={t('common.close')} onClick={onClose}>
          <Icon icon={faXmark} />
        </Button>
      </div>
      <StyleForm key={annotation.id} variant={variant} style={style} onChange={handleChange} onDelete={onDelete} />
    </>
  );

  if (isMobile) {
    return (
      <Card
        role="dialog"
        aria-label={t(KIND_LABEL_KEYS[annotation.kind])}
        className="fixed inset-x-2 bottom-2 z-1001 max-h-[60vh] gap-0 overflow-y-auto p-3 shadow-xl"
      >
        {content}
      </Card>
    );
  }

  // Off screen: nothing to point at (spec 8.2). It comes back when the annotation scrolls into view.
  const visible =
    rect && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
  if (!visible) return null;

  return (
    <Popover open modal={false} onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor asChild>
        <div
          aria-hidden
          className="pointer-events-none fixed"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        />
      </PopoverAnchor>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={8}
        aria-label={t(KIND_LABEL_KEYS[annotation.kind])}
        className="max-h-(--radix-popover-content-available-height) w-[280px] overflow-y-auto p-3"
        // The document keeps focus and keys; the selection, not a click outside, decides when this closes.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        {content}
      </PopoverContent>
    </Popover>
  );
}
