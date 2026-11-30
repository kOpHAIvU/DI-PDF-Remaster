import { WebViewerInstance } from '@pdftron/webviewer';
import { useEffect, useState } from 'react';

import { ColorSwatches, SectionLabel, SegmentedToggle, SliderRow } from '~/components/AnnotationControls';
import { SHAPE_TOOLS } from '~/constants/annotationTools';
import { useTranslation } from '~/hooks/useTranslation';
import { cn } from '~/lib/utils';
import { COLORS, RgbaColor, toOpacity } from '~/utils/annotationColor';

type StyleTab = 'fill' | 'stroke';

/** Toolbar dropdown: pick a shape tool and the style new shapes are drawn with. */
export function Shape({ instance }: { instance: WebViewerInstance | null }) {
  const { t } = useTranslation();

  const [selectedStyle, setSelectedStyle] = useState<StyleTab>('fill');
  const [selectedShape, setSelectedShape] = useState<string | null>(null);
  const [strokeWidth, setStrokeWidth] = useState(5);
  const [fillColor, setFillColor] = useState<RgbaColor>(COLORS[0]);
  const [strokeColor, setStrokeColor] = useState<RgbaColor>(COLORS[1]);
  const [opacity, setOpacity] = useState(100);

  const handleSelectShape = (tool: string) => {
    if (!instance) return;
    setSelectedShape(tool);
    instance.UI.setToolMode(tool);
  };

  useEffect(() => {
    if (!instance || !selectedShape) return;
    instance.Core.documentViewer.getTool(selectedShape).setStyles({
      StrokeThickness: strokeWidth,
      FillColor: fillColor,
      StrokeColor: strokeColor,
      Opacity: toOpacity(opacity),
    });
  }, [opacity, strokeWidth, fillColor, strokeColor, instance, selectedShape]);

  return (
    <div className="absolute bottom-[calc(100%+10px)] right-0 z-50 min-w-[260px] rounded-xl border border-border bg-card p-3 shadow-xl">
      <SectionLabel>{t('annotation.shape')}</SectionLabel>
      <div className="my-2 flex items-center justify-between gap-1.5 rounded-lg bg-muted p-1">
        {SHAPE_TOOLS.map(({ tool, width, height, viewBox, path }) => (
          <button
            key={tool}
            type="button"
            aria-label={tool}
            className={cn(
              'flex h-9 flex-1 cursor-pointer items-center justify-center rounded-md transition-colors',
              selectedShape === tool ? 'bg-background shadow-sm' : 'hover:bg-background/50',
            )}
            onClick={() => handleSelectShape(tool)}
          >
            <svg width={width} height={height} viewBox={viewBox} fill="none">
              <path d={path} fill="currentColor" />
            </svg>
          </button>
        ))}
      </div>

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
    </div>
  );
}
