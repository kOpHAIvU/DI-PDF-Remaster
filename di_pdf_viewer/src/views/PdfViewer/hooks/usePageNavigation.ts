import { useCallback, useEffect, useState } from 'react';

import type { PdfEngine } from '~/lib/pdf-engine';

/** Current page / page count synced with the engine. */
export function usePageNavigation(engine: PdfEngine | null) {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  useEffect(() => {
    if (!engine) return undefined;
    setCurrentPage(engine.pages.current());
    setTotalPages(engine.pages.count());
    return engine.on('page', setCurrentPage);
  }, [engine]);

  const goToPage = useCallback(
    (page: number) => {
      if (!engine) return;
      const bounded = Math.max(1, Math.min(engine.pages.count(), page));
      setCurrentPage(bounded);
      engine.pages.goTo(bounded);
    },
    [engine],
  );

  return { currentPage, totalPages, goToPage };
}
