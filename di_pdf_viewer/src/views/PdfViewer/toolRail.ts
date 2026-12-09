import type { ToolId } from '~/lib/pdf-engine';

import { RAIL_ITEMS } from './components/constants';
import type { RailItem } from './components/types';

/** The rail button that covers `tool`. */
export const railItemOf = (tool: ToolId): RailItem =>
  RAIL_ITEMS.find((item) => item.tools.includes(tool))?.id ?? 'select';
