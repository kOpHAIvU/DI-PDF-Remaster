import { Core, WebViewerInstance } from '@pdftron/webviewer';
import { useEffect, useState } from 'react';

import {
  ColorSwatches,
  DeleteAnnotationButton,
  SectionLabel,
  SegmentedToggle,
  SliderRow,
} from '~/components/AnnotationControls';
import { useTranslation } from '~/hooks/useTranslation';
import { COLORS, RgbaColor, toOpacity, toPDFColor, toPlainColorObject } from '~/utils/annotationColor';

type StyleTab = 'fill' | 'stroke';

/** Style props shared by rectangle / ellipse / polygon / line annotations. */
export type ShapeAnnotation = Core.Annotations.Annotation & {
  StrokeThickness: number;
  FillColor: Core.Annotations.Color;
  StrokeColor: Core.Annotations.Color;
  Opacity: number;
};

interface ShapePopProps {
  instance: WebViewerInstance | null;
  selectedAnnot: ShapeAnnotation;
}

/** Floating editor for the currently selected shape annotation. */
export function ShapePop({ instance, selectedAnnot }: ShapePopProps) {
  const { t } = useTranslation();

  const [selectedStyle, setSelectedStyle] = useState<StyleTab>('fill');
  const [strokeWidth, setStrokeWidth] = useState<number>(selectedAnnot.StrokeThickness);
  const [fillColor, setFillColor] = useState<RgbaColor>(toPlainColorObject(selectedAnnot.FillColor));
  const [strokeColor, setStrokeColor] = useState<RgbaColor>(toPlainColorObject(selectedAnnot.StrokeColor));
  const [opacity, setOpacity] = useState<number>(selectedAnnot.Opacity * 100);

  useEffect(() => {
    if (!instance) return;
    const { annotationManager } = instance.Core;

    selectedAnnot.StrokeColor = toPDFColor(instance, strokeColor)!;
    selectedAnnot.FillColor = toPDFColor(instance, fillColor)!;
    selectedAnnot.Opacity = toOpacity(opacity);
    selectedAnnot.StrokeThickness = strokeWidth;

    annotationManager.redrawAnnotation(selectedAnnot);
    annotationManager.trigger('annotationChanged', [[selectedAnnot], 'modify', {}]);
    annotationManager.updateAnnotation(selectedAnnot);
  }, [opacity, strokeWidth, fillColor, strokeColor, instance, selectedAnnot]);

  return (
    <div className="min-w-[250px] rounded-lg border border-border bg-card p-3 shadow-xl">
      <SectionLabel>{t('annotation.style')}</SectionLabel>
      <SegmentedToggle
        value={selectedStyle}
        onChange={setSelectedStyle}
        options={[
          { value: 'fill', label: t('annotation.fill') },
          { value: 'stroke', label: t('annotation.stroke') },
        ]}
      />

      {selectedStyle === 'stroke' && (
        <SliderRow value={strokeWidth} onChange={setStrokeWidth} unit="px" withWidthIcon />
      )}

      <ColorSwatches
        colors={COLORS}
        selected={selectedStyle === 'fill' ? fillColor : strokeColor}
        onSelect={selectedStyle === 'fill' ? setFillColor : setStrokeColor}
      />

      <SectionLabel>{t('annotation.opacity')}</SectionLabel>
      <SliderRow value={opacity} onChange={setOpacity} unit="%" />

      <DeleteAnnotationButton onDelete={() => instance?.Core.annotationManager.deleteAnnotation(selectedAnnot)} />
    </div>
  );
}
