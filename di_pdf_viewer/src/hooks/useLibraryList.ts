import { useCallback, useEffect, useRef, useState } from 'react';

import { useLibrary } from '~/contexts/LibraryContext';
import { LibraryItem, LibraryPage } from '~/services/types';

/**
 * One paginated file list (append on scroll). `load(page)` fetches a page; when `key` changes the list starts again
 * from page 1, and it reloads whenever the library changes something (upload, move, Trash, star).
 */
export function useLibraryList(load: (page: number) => Promise<LibraryPage>, key: string) {
  const { version } = useLibrary();
  const [rows, setRows] = useState<LibraryItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  // A new query or a library change: back to page 1 (the first render already loads page 1).
  const isFirst = useRef(true);
  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    setRows([]);
    setPage(1);
    setReloadKey((value) => value + 1);
  }, [key, version]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    loadRef
      .current(page)
      .then((result) => {
        if (cancelled) return;
        setTotalRecords(result.totalRecords);
        setTotalPages(result.totalPages);
        setRows((previous) => (page === 1 ? result.rows : [...previous, ...result.rows]));
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        console.error('List error:', reason);
        setError(reason);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  const loadMore = useCallback(() => {
    if (!isLoading && page < totalPages) setPage((value) => value + 1);
  }, [isLoading, page, totalPages]);

  const reload = useCallback(() => {
    setRows([]);
    setPage(1);
    setReloadKey((value) => value + 1);
  }, []);

  return { rows, totalRecords, isLoading, error, hasMore: page < totalPages, loadMore, reload };
}
