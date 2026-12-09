import { useEffect, useState } from 'react';

import type { PdfEngine, ToolId } from '~/lib/pdf-engine';

/** The active tool, and whether a picture is armed for placement. */
export function useActiveTool(engine: PdfEngine | null) {
  const [state, setState] = useState<{ tool: ToolId; placing: boolean }>({ tool: 'select', placing: false });

  useEffect(() => {
    if (!engine) return undefined;
    const read = () => setState({ tool: engine.getTool(), placing: engine.isPlacing() });
    read();
    return engine.on('tool', read);
  }, [engine]);

  return state;
}
