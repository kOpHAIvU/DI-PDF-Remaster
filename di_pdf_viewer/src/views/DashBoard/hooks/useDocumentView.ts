import { useCallback, useState } from 'react';

import { DEFAULT_VIEW, DOCUMENT_VIEWS, VIEW_STORAGE_KEY } from '../components/constants';
import { DocumentView } from '../components/types';

const readView = (): DocumentView => {
  try {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY) as DocumentView | null;
    return stored && DOCUMENT_VIEWS.includes(stored) ? stored : DEFAULT_VIEW;
  } catch {
    // Storage blocked (private mode, sandboxed iframe): fall back to the default.
    return DEFAULT_VIEW;
  }
};

/** Grid or list for the Recent documents, remembered on this browser. Grid the first time. */
export function useDocumentView() {
  const [view, setViewState] = useState<DocumentView>(readView);

  const setView = useCallback((next: DocumentView) => {
    setViewState(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // Not remembered, but the switch still applies for this visit.
    }
  }, []);

  return { view, setView };
}
