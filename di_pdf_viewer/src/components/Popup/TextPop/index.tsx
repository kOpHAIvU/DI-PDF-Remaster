import { Core, WebViewerInstance } from '@pdftron/webviewer';
import { Card } from '@vulh/dsys';
import { useEffect, useState } from 'react';

import {
  ColorSwatches,
  DeleteAnnotationButton,
  SectionLabel,
  SegmentedToggle,
  SliderRow,
} from '~/components/AnnotationControls';
import { FontSelects } from '~/components/AnnotationControls/FontSelects';
import { useTranslation } from '~/hooks/useTranslation';
import { COLORS, OPAQUE_COLORS, RgbaColor, toOpacity, toPDFColor, toPlainColorObject } from '~/utils/annotationColor';

type FrameTab = 'fill' | 'border';

interface TextPopProps {
  instance: WebViewerInstance | null;
  selectedAnnot: Core.Annotations.FreeTextAnnotation;
}

/** Floating editor for the currently selected free-text annotation. */
export function TextPop({ instance, selectedAnnot }: TextPopProps) {
  const { t } = useTranslation();

  const [fontFamily, setFontFamily] = useState(selectedAnnot.Font);
  const [fontSize, setFontSize] = useState<string>(selectedAnnot.FontSize);
  const [textColor, setTextColor] = useState<RgbaColor>(toPlainColorObject(selectedAnnot.TextColor));
  const [fillColor, setFillColor] = useState<RgbaColor>(toPlainColorObject(selectedAnnot.FillColor));
  const [borderColor, setBorderColor] = useState<RgbaColor>(toPlainColorObject(selectedAnnot.StrokeColor));
  const [borderWidth, setBorderWidth] = useState<number>(selectedAnnot.StrokeThickness);
  const [opacity, setOpacity] = useState<number>(selectedAnnot.Opacity * 100);
  const [selectedStyle, setSelectedStyle] = useState<FrameTab>('fill');

  useEffect(() => {
    if (!instance) return;
    const { annotationManager, documentViewer } = instance.Core;
    const doc = documentViewer.getDocument();
    const pageNumber = selectedAnnot.getPageNumber();

    selectedAnnot.Font = fontFamily;
    selectedAnnot.FontSize = fontSize;
    selectedAnnot.TextColor = toPDFColor(instance, textColor)!;
    selectedAnnot.FillColor = toPDFColor(instance, fillColor)!;
    selectedAnnot.StrokeColor = toPDFColor(instance, borderColor)!;
    selectedAnnot.StrokeThickness = borderWidth;
    selectedAnnot.Opacity = toOpacity(opacity);

    selectedAnnot.fitText(doc.getPageInfo(pageNumber), doc.getPageMatrix(pageNumber), doc.getPageRotation(pageNumber));
    annotationManager.redrawAnnotation(selectedAnnot);
  }, [instance, selectedAnnot, fontFamily, fontSize, textColor, fillColor, borderColor, borderWidth, opacity]);

  return (
    <Card className="w-full gap-2 p-3 shadow-xl md:w-[280px]">
      <SectionLabel>{t('annotation.textStyle')}</SectionLabel>
      <FontSelects
        fontFamily={fontFamily}
        fontSize={fontSize}
        onFontFamilyChange={setFontFamily}
        onFontSizeChange={setFontSize}
      />
      <ColorSwatches colors={OPAQUE_COLORS} selected={textColor} onSelect={setTextColor} />

      <SectionLabel>{t('annotation.frameStyle')}</SectionLabel>
      <SegmentedToggle
        value={selectedStyle}
        onChange={setSelectedStyle}
        options={[
          { value: 'fill', label: t('annotation.fill') },
          { value: 'border', label: t('annotation.borderLine') },
        ]}
      />
      <ColorSwatches
        colors={COLORS}
        selected={selectedStyle === 'fill' ? fillColor : borderColor}
        onSelect={selectedStyle === 'fill' ? setFillColor : setBorderColor}
      />
      {selectedStyle === 'border' && (
        <SliderRow
          value={borderWidth}
          onChange={setBorderWidth}
          unit="px"
          withWidthIcon
          label={t('annotation.borderLine')}
        />
      )}

      <SectionLabel>{t('annotation.opacity')}</SectionLabel>
      <SliderRow value={opacity} onChange={setOpacity} unit="%" label={t('annotation.opacity')} />

      <DeleteAnnotationButton onDelete={() => instance?.Core.annotationManager.deleteAnnotation(selectedAnnot)} />
    </Card>
  );
}
