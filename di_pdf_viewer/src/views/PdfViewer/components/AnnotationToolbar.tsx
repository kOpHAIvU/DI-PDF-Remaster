import { faShapes, faTextHeight } from '@fortawesome/free-solid-svg-icons';
import { WebViewerInstance } from '@pdftron/webviewer';
import { Card, Icon, ToggleGroup, ToggleGroupItem } from '@vulh/dsys';
import { useState } from 'react';

import { Shape } from '~/components/DropDown/Shape';
import { Text } from '~/components/DropDown/Text';
import { FREE_TEXT_TOOL } from '~/constants/annotationTools';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';

import { ToolPanel } from './types';

/** Bottom-right Shape / Type switcher with their style dropdowns. */
export function AnnotationToolbar({ instance }: { instance: WebViewerInstance | null }) {
  const { t } = useTranslation();
  const [panel, setPanel] = useState<ToolPanel | null>(null);
  // Icon-only tool buttons on phones (labels stay as aria-label).
  const { sm } = useBreakpoint();

  const handlePanelChange = (next: string) => {
    if (!instance) return;
    const nextPanel = (next || null) as ToolPanel | null;
    setPanel(nextPanel);
    if (nextPanel === 'text') instance.UI.setToolMode(FREE_TEXT_TOOL);
  };

  return (
    <Card className="absolute right-2 bottom-16 z-20 flex-row items-center p-1 shadow-lg sm:right-4">
      {/* Clicking the open tool again closes its panel (the group allows an empty value). */}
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

      {panel === 'shape' && <Shape instance={instance} />}
      {panel === 'text' && <Text instance={instance} />}
    </Card>
  );
}
