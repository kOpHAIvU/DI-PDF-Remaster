import { useEffect, useState } from 'react';

import type { HistoryState, PdfEngine } from '~/lib/pdf-engine';

export function useHistoryState(engine: PdfEngine | null) {
  const [state, setState] = useState<HistoryState>(() => ({
    canUndo: engine?.canUndo() ?? false,
    canRedo: engine?.canRedo() ?? false,
  }));

  useEffect(() => {
    if (!engine) return undefined;
    setState({ canUndo: engine.canUndo(), canRedo: engine.canRedo() });
    return engine.on('history', setState);
  }, [engine]);

  return {
    ...state,
    undo: () => engine?.undo(),
    redo: () => engine?.redo(),
  };
}
