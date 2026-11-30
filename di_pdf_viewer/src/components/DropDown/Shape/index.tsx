import { WebViewerInstance } from '@pdftron/webviewer';
import { Button, Card, cn, Icon } from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { ColorSwatches, SectionLabel, SegmentedToggle, SliderRow } from '~/components/AnnotationControls';
import { SHAPE_TOOLS } from '~/constants/annotationTools';
import { useTranslation } from '~/hooks/useTranslation';
import { COLORS, RgbaColor, toOpacity } from '~/utils/annotationColor';

import { StyleTab } from './types';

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
    <Card className="absolute right-0 bottom-[calc(100%+10px)] z-50 w-[min(280px,calc(100vw-1rem))] gap-2 p-3 shadow-xl">
      <SectionLabel>{t('annotation.shape')}</SectionLabel>
      <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
        {SHAPE_TOOLS.map(({ tool, icon, labelKey, iconClass }) => (
          <Button
            key={tool}
            variant="ghost"
            size="sm"
            aria-label={t(labelKey)}
            aria-pressed={selectedShape === tool}
            className={cn('flex-1', selectedShape === tool && 'bg-background shadow-xs hover:bg-background')}
            onClick={() => handleSelectShape(tool)}
          >
            <Icon icon={icon} className={iconClass} />
          </Button>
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
        <SliderRow
          value={strokeWidth}
          onChange={setStrokeWidth}
          unit="px"
          withWidthIcon
          label={t('annotation.stroke')}
        />
      )}

      <ColorSwatches
        colors={COLORS}
        selected={selectedStyle === 'fill' ? fillColor : strokeColor}
        onSelect={selectedStyle === 'fill' ? setFillColor : setStrokeColor}
      />

      <SectionLabel>{t('annotation.opacity')}</SectionLabel>
      <SliderRow value={opacity} onChange={setOpacity} unit="%" label={t('annotation.opacity')} />
    </Card>
  );
}
