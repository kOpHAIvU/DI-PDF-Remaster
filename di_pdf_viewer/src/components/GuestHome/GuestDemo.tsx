import { Card, Icon, Text, ToggleGroup, ToggleGroupItem } from '@vulh/dsys';
import { useState } from 'react';

import AuthPreview from '~/components/AuthPreview';
import { PreviewTool } from '~/components/AuthPreview/types';
import { useTranslation } from '~/hooks/useTranslation';

import { DEFAULT_DEMO_TOOL, DEMO_TOOLS } from './constants';

/**
 * The guest home's "Try it" card (first-visit design spec 4): four tools applied to the sign-in page's sample page.
 * Nothing is sent or stored. The page itself is decorative; the hint line says what changed.
 */
export function GuestDemo() {
  const { t } = useTranslation();
  const [tool, setTool] = useState<PreviewTool>(DEFAULT_DEMO_TOOL);

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <Text variant="muted" id="guest-demo-label">
          {t('guestHome.demo.label')}
        </Text>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={tool}
          // Radix sends "" when the pressed item is pressed again; keep one tool on.
          onValueChange={(value) => value && setTool(value as PreviewTool)}
          aria-labelledby="guest-demo-label"
        >
          {DEMO_TOOLS.map(({ id, icon }) => (
            // flex-none: dsys items share the row equally, which cut off the longest label ("Highlight").
            <ToggleGroupItem key={id} value={id} className="flex-none gap-1.5 px-3">
              <Icon icon={icon} />
              {t(`guestHome.demo.tools.${id}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <AuthPreview tool={tool} variant="card" className="m-0 flex rounded-none border-0 border-y py-6" />
      <Text role="status" variant="muted" className="px-4 py-3">
        {t(`guestHome.demo.hints.${tool}`)} {t('guestHome.demo.notSaved')}
      </Text>
    </Card>
  );
}
