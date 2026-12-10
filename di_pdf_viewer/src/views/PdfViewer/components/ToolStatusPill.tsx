import { Card } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { PLACE_HINT_KEYS, TOOL_HINT_KEYS } from './constants';
import { ToolStatusPillProps } from './types';

/** While a tool waits for input: its next step and "Esc to cancel", at the top centre (spec 11.2). */
export function ToolStatusPill({ tool, placing, noText = false }: ToolStatusPillProps) {
  const { t } = useTranslation();
  let key = placing ? PLACE_HINT_KEYS[tool] : TOOL_HINT_KEYS[tool];
  // Known issue 14: a markup tool over a page with nothing to mark says so instead.
  if (noText && !placing) key = 'viewer.tools.hintNoText';
  if (!key) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-14">
      <Card role="status" className="rounded-full px-3 py-1.5 text-xs text-muted-foreground shadow-md">
        {t(key)} · {t('viewer.tools.cancelHint')}
      </Card>
    </div>
  );
}
