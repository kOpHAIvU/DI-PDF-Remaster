import { useCallback, useEffect, useState } from 'react';

import { documentService } from '~/services/documentService';
import { RecentDocument } from '~/services/types';

/** 12 fills the 2, 3 and 4 column grids. */
const PAGE_SIZE = 12;

/** Paginated "recent documents" list with sort toggle and append-on-scroll. */
export function useRecentDocuments(enabled: boolean) {
  const [rows, setRows] = useState<RecentDocument[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [isDesc, setIsDesc] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    setIsLoading(true);
    documentService
      .getRecentDocuments({ page, limit: PAGE_SIZE, isDesc })
      .then((result) => {
        if (cancelled) return;
        setTotalRecords(result.totalRecords);
        setTotalPages(result.totalPages);
        setRows((prev) => (page === 1 ? result.rows : [...prev, ...result.rows]));
      })
      .catch((error: unknown) => console.error('Get documents error:', error))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, page, isDesc, reloadKey]);

  const resetToFirstPage = () => {
    setRows([]);
    setPage(1);
  };

  const toggleSort = useCallback(() => {
    resetToFirstPage();
    setIsDesc((prev) => !prev);
  }, []);

  /** Re-fetch from page 1 (e.g. after an upload). */
  const reload = useCallback(() => {
    documentService.invalidateRecentDocuments();
    resetToFirstPage();
    setReloadKey((key) => key + 1);
  }, []);

  const loadMore = useCallback(() => {
    if (!isLoading && page < totalPages) setPage((prev) => prev + 1);
  }, [isLoading, page, totalPages]);

  return {
    rows,
    totalRecords,
    isDesc,
    isLoading,
    isEmpty: !isLoading && rows.length === 0,
    hasMore: page < totalPages,
    toggleSort,
    loadMore,
    reload,
  };
}
