import { faShapes, faTextHeight } from '@fortawesome/free-solid-svg-icons';
import { WebViewerInstance } from '@pdftron/webviewer';
import { Button, Card, Icon, Separator } from '@vulh/dsys';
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

  const toggle = (next: ToolPanel) => setPanel((prev) => (prev === next ? null : next));

  return (
    <Card className="absolute right-2 bottom-16 z-20 flex-row items-center gap-1 p-1 shadow-lg sm:right-4">
      <Button
        variant={panel === 'shape' ? 'default' : 'ghost'}
        size={sm ? 'sm' : 'icon-sm'}
        aria-label={sm ? undefined : t('viewer.shape')}
        aria-pressed={panel === 'shape'}
        onClick={() => toggle('shape')}
      >
        <Icon icon={faShapes} />
        {sm && t('viewer.shape')}
      </Button>

      <Separator orientation="vertical" className="h-5" />

      <Button
        variant={panel === 'text' ? 'default' : 'ghost'}
        size={sm ? 'sm' : 'icon-sm'}
        aria-label={sm ? undefined : t('viewer.type')}
        aria-pressed={panel === 'text'}
        onClick={() => {
          if (!instance) return;
          toggle('text');
          instance.UI.setToolMode(FREE_TEXT_TOOL);
        }}
      >
        <Icon icon={faTextHeight} />
        {sm && t('viewer.type')}
      </Button>

      {panel === 'shape' && <Shape instance={instance} />}
      {panel === 'text' && <Text instance={instance} />}
    </Card>
  );
}
