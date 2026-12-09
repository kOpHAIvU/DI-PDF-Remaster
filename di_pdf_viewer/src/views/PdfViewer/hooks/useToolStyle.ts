import { useEffect, useState } from 'react';

import type { PdfEngine, ToolId, ToolStyle } from '~/lib/pdf-engine';

/** The style `tool` draws with next, and a setter that applies a change to it (spec 11.3). */
export function useToolStyle(engine: PdfEngine, tool: ToolId) {
  const [style, setStyle] = useState<Partial<ToolStyle>>(() => engine.getToolStyle(tool));
  useEffect(() => setStyle(engine.getToolStyle(tool)), [engine, tool]);

  const change = (patch: Partial<ToolStyle>) => {
    engine.setToolStyle(tool, patch);
    setStyle((current) => ({ ...current, ...patch }));
  };
  return [style, change] as const;
}
