import { faShapes, faTextHeight } from '@fortawesome/free-solid-svg-icons';
import { Card, Icon, ToggleGroup, ToggleGroupItem } from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { SectionLabel, SegmentedToggle } from '~/components/AnnotationControls';
import { StyleForm, STYLE_VARIANT_BY_TOOL } from '~/components/AnnotationStyle';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import type { ToolId, ToolStyle } from '~/lib/pdf-engine';

import { SHAPE_TOOLS } from './constants';
import { AnnotationToolbarProps, ToolPanel } from './types';

/** Bottom-right Shape / Type switcher with the style the next annotation is drawn with. */
export function AnnotationToolbar({ engine }: AnnotationToolbarProps) {
  const { t } = useTranslation();
  // Icon-only tool buttons on phones (labels stay as aria-label).
  const { sm } = useBreakpoint();
  const [tool, setTool] = useState<ToolId>(engine.getTool());
  const [style, setStyle] = useState<Partial<ToolStyle>>({});

  // The tool also changes from the keyboard and from Esc: the panel follows it.
  useEffect(() => engine.on('tool', setTool), [engine]);
  useEffect(() => setStyle(engine.getToolStyle(tool)), [engine, tool]);

  let panel: ToolPanel | null = null;
  if (tool === 'text') panel = 'text';
  else if (SHAPE_TOOLS.some((shape) => shape.tool === tool)) panel = 'shape';

  const handlePanelChange = (next: string) => {
    if (next === 'text') engine.setTool('text');
    else if (next === 'shape') engine.setTool(SHAPE_TOOLS[0].tool);
    else engine.setTool('select');
  };

  const handleStyleChange = (patch: Partial<ToolStyle>) => {
    engine.setToolStyle(tool, patch);
    setStyle((current) => ({ ...current, ...patch }));
  };

  const variant = STYLE_VARIANT_BY_TOOL[tool];

  return (
    <Card className="absolute right-2 bottom-16 z-20 flex-row items-center p-1 shadow-lg sm:right-4">
      {/* Clicking the open tool again closes its panel and goes back to Select. */}
      <ToggleGroup
        type="single"
        size="sm"
        aria-label={t('viewer.annotationTools')}
        value={panel ?? ''}
        onValueChange={handlePanelChange}
      >
        <ToggleGroupItem value="shape" aria-label={sm ? undefined : t('viewer.shape')}>
          <Icon icon={faShapes} />
          {sm && t('viewer.shape')}
        </ToggleGroupItem>
        <ToggleGroupItem value="text" aria-label={sm ? undefined : t('viewer.type')}>
          <Icon icon={faTextHeight} />
          {sm && t('viewer.type')}
        </ToggleGroupItem>
      </ToggleGroup>

      {panel && variant && (
        <Card className="absolute right-0 bottom-[calc(100%+10px)] z-50 w-[min(280px,calc(100vw-1rem))] gap-2 p-3 shadow-xl">
          {panel === 'shape' && (
            <>
              <SectionLabel>{t('annotation.shape')}</SectionLabel>
              <SegmentedToggle
                label={t('annotation.shape')}
                value={tool}
                onChange={(next) => engine.setTool(next)}
                options={SHAPE_TOOLS.map(({ tool: value, icon, labelKey, iconClass }) => ({
                  value,
                  ariaLabel: t(labelKey),
                  icon,
                  iconClassName: iconClass,
                }))}
              />
            </>
          )}
          <StyleForm variant={variant} style={style} onChange={handleStyleChange} />
        </Card>
      )}
    </Card>
  );
}
