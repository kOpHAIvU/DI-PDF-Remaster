import { useState } from 'react';

import {
  ColorSwatches,
  DeleteAnnotationButton,
  SectionLabel,
  SegmentedToggle,
  SliderRow,
} from '~/components/AnnotationControls';
import { FontSelects } from '~/components/AnnotationControls/FontSelects';
import { useTranslation } from '~/hooks/useTranslation';
import { COLORS, OPAQUE_COLORS, toOpacity, toPercent } from '~/utils/annotationColor';

import { MAX_STROKE_WIDTH, STYLE_FALLBACK } from './constants';
import { ShapeTab, StyleFormProps } from './types';

export { STYLE_VARIANT_BY_KIND, STYLE_VARIANT_BY_TOOL } from './constants';
export type { StyleVariant } from './types';

/**
 * The style fields of one annotation kind. The toolbar uses it for the next annotation a tool draws, the selection
 * editor for the selected one; both pass the style they have and apply each change as it comes.
 */
export function StyleForm({ variant, style, onChange, onDelete }: StyleFormProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ShapeTab>('fill');
  const value = { ...STYLE_FALLBACK, ...style };
  const isText = variant === 'text';
  const hasFill = variant === 'shape' || isText;
  const showStrokeWidth = variant === 'line' || (hasFill && tab === 'stroke');
  const strokeLabel = isText ? t('annotation.borderLine') : t('annotation.stroke');
  const styleLabel = isText ? t('annotation.frameStyle') : t('annotation.style');

  const strokeWidthRow = (
    <SliderRow
      value={value.strokeWidth}
      onChange={(strokeWidth) => onChange({ strokeWidth })}
      min={variant === 'line' ? 1 : 0}
      max={MAX_STROKE_WIDTH}
      unit="px"
      withWidthIcon
      label={strokeLabel}
    />
  );

  return (
    <div className="flex flex-col gap-2">
      {isText && (
        <>
          <SectionLabel>{t('annotation.textStyle')}</SectionLabel>
          <FontSelects
            fontFamily={value.fontFamily}
            fontSize={value.fontSize}
            onFontFamilyChange={(fontFamily) => onChange({ fontFamily })}
            onFontSizeChange={(fontSize) => onChange({ fontSize })}
          />
          <ColorSwatches
            label={t('annotation.textColor')}
            colors={OPAQUE_COLORS}
            selected={value.fontColor}
            onSelect={(fontColor) => fontColor && onChange({ fontColor })}
          />
        </>
      )}

      {(variant === 'line' || variant === 'markup') && (
        <>
          <SectionLabel>{variant === 'markup' ? t('annotation.colour') : t('annotation.style')}</SectionLabel>
          <ColorSwatches
            label={variant === 'markup' ? t('annotation.colour') : strokeLabel}
            colors={OPAQUE_COLORS}
            selected={value.color}
            onSelect={(color) => color && onChange({ color })}
          />
        </>
      )}
      {hasFill && (
        <>
          <SectionLabel>{styleLabel}</SectionLabel>
          <SegmentedToggle
            label={styleLabel}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'fill', label: t('annotation.fill') },
              { value: 'stroke', label: strokeLabel },
            ]}
          />
          <ColorSwatches
            label={tab === 'fill' ? t('annotation.fill') : strokeLabel}
            colors={COLORS}
            selected={tab === 'fill' ? value.fill : value.color}
            onSelect={(color) => onChange(tab === 'fill' ? { fill: color } : { color })}
          />
        </>
      )}

      {showStrokeWidth && strokeWidthRow}

      <SectionLabel>{t('annotation.opacity')}</SectionLabel>
      <SliderRow
        value={toPercent(value.opacity)}
        onChange={(percent) => onChange({ opacity: toOpacity(percent) })}
        unit="%"
        label={t('annotation.opacity')}
      />

      {onDelete && <DeleteAnnotationButton onDelete={onDelete} />}
    </div>
  );
}
