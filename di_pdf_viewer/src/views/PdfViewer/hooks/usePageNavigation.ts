import { WebViewerInstance } from '@pdftron/webviewer';
import { useCallback, useEffect, useState } from 'react';

/** Current page / page count synced with WebViewer. */
export function usePageNavigation(instance: WebViewerInstance | null, isDocumentLoaded: boolean) {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    if (!instance || !isDocumentLoaded) return undefined;
    const { documentViewer } = instance.Core;

    const sync = () => {
      setCurrentPage(documentViewer.getCurrentPage());
      setTotalPages(documentViewer.getPageCount());
    };
    sync();
    documentViewer.addEventListener('pageNumberUpdated', sync);
    return () => documentViewer.removeEventListener('pageNumberUpdated', sync);
  }, [instance, isDocumentLoaded]);

  const goToPage = useCallback(
    (page: number) => {
      if (!instance || !isDocumentLoaded) return;
      const bounded = Math.max(1, Math.min(totalPages, page));
      setCurrentPage(bounded);
      instance.Core.documentViewer.setCurrentPage(bounded, true);
    },
    [instance, isDocumentLoaded, totalPages],
  );

  return { currentPage, totalPages, goToPage };
}
