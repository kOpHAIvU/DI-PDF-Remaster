import { useCallback, useEffect, useState } from 'react';

import { searchService } from '~/services/searchService';
import { SearchFilters, SearchResponse } from '~/services/types';

import { SearchResultsState } from './types';

/**
 * Runs the search for these filters (aborting the previous one) and appends more on scroll with the cursor.
 * `filtersKey` must change whenever `filters` does.
 */
export function useSearchResults(filters: SearchFilters, filtersKey: string): SearchResultsState {
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [items, setItems] = useState<SearchResponse['items']>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!filters.q.trim()) {
      setResponse(null);
      setItems([]);
      return undefined;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    setItems([]);
    searchService
      .search(filters, null, controller.signal)
      .then((result) => {
        setResponse(result);
        setItems(result.items);
        setCursor(result.nextCursor);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Search error:', reason);
        setError(reason);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
    // `filtersKey` stands for `filters`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey, retryKey]);

  const loadMore = useCallback(() => {
    if (!cursor || isLoading || isLoadingMore) return;
    setIsLoadingMore(true);
    searchService
      .search(filters, cursor)
      .then((result) => {
        setItems((previous) => [...previous, ...result.items]);
        setCursor(result.nextCursor);
      })
      .catch((reason: unknown) => console.error('Search more error:', reason))
      .finally(() => setIsLoadingMore(false));
  }, [cursor, filters, isLoading, isLoadingMore]);

  return {
    items,
    total: response?.total ?? 0,
    counts: response?.counts ?? null,
    didYouMean: response?.didYouMean ?? null,
    degraded: response?.degraded ?? false,
    isLoading,
    isLoadingMore,
    error,
    hasMore: !!cursor,
    loadMore,
    retry: () => setRetryKey((value) => value + 1),
  };
}
