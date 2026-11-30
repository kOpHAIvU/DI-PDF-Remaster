import { WebViewerInstance } from '@pdftron/webviewer';
import { useEffect, useState } from 'react';

import { ColorSwatches, SectionLabel, SegmentedToggle, SliderRow } from '~/components/AnnotationControls';
import { FontSelects } from '~/components/AnnotationControls/FontSelects';
import { FREE_TEXT_TOOL } from '~/constants/annotationTools';
import { useTranslation } from '~/hooks/useTranslation';
import { COLORS, OPAQUE_COLORS, RgbaColor, toOpacity } from '~/utils/annotationColor';

type FrameTab = 'fill' | 'border';

/** Toolbar dropdown: style used by the free-text tool for new text boxes. */
export function Text({ instance }: { instance: WebViewerInstance | null }) {
  const { t } = useTranslation();

  const [fontFamily, setFontFamily] = useState('Helvetica');
  const [fontSize, setFontSize] = useState('12pt');
  const [textColor, setTextColor] = useState<RgbaColor>(COLORS[1]);
  const [borderColor, setBorderColor] = useState<RgbaColor>(COLORS[0]);
  const [fillColor, setFillColor] = useState<RgbaColor>(COLORS[0]);
  const [selectedStyle, setSelectedStyle] = useState<FrameTab>('fill');
  const [borderWidth, setBorderWidth] = useState(1);
  const [opacity, setOpacity] = useState(50);

  useEffect(() => {
    if (!instance) return;
    instance.Core.documentViewer.getTool(FREE_TEXT_TOOL).setStyles({
      FontSize: fontSize,
      Font: fontFamily,
      TextColor: textColor,
      StrokeColor: borderColor,
      StrokeThickness: borderWidth,
      FillColor: fillColor,
      Opacity: toOpacity(opacity),
    });
  }, [instance, fontSize, fontFamily, textColor, fillColor, borderColor, borderWidth, opacity]);

  return (
    <div className="absolute bottom-[calc(100%+10px)] right-0 z-50 min-w-[260px] rounded-xl border border-border bg-card p-3 shadow-xl">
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
        <SliderRow value={borderWidth} onChange={setBorderWidth} unit="px" withWidthIcon />
      )}

      <SectionLabel>{t('annotation.opacity')}</SectionLabel>
      <SliderRow value={opacity} onChange={setOpacity} unit="%" />
    </div>
  );
}
