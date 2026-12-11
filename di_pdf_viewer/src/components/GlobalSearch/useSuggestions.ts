import { useEffect, useState } from 'react';

import { SUGGEST_DEBOUNCE_MS, SUGGEST_MIN_CHARS } from '~/constants/organize';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { searchService } from '~/services/searchService';

import { SuggestionsState } from './types';

/**
 * Typeahead after `SUGGEST_DEBOUNCE_MS` of no typing and at least `SUGGEST_MIN_CHARS` characters. Each new query
 * aborts the previous request. While loading, the last rows stay on screen.
 */
export function useSuggestions(query: string): SuggestionsState {
  const debounced = useDebouncedValue(query.trim(), SUGGEST_DEBOUNCE_MS);
  const [state, setState] = useState<SuggestionsState>({ files: [], folders: [], isLoading: false, hasError: false });

  useEffect(() => {
    if (debounced.length < SUGGEST_MIN_CHARS) {
      setState({ files: [], folders: [], isLoading: false, hasError: false });
      return undefined;
    }
    const controller = new AbortController();
    setState((current) => ({ ...current, isLoading: true, hasError: false }));
    searchService
      .suggest(debounced, controller.signal)
      .then((result) => setState({ files: result.files, folders: result.folders, isLoading: false, hasError: false }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Suggest error:', error);
        setState((current) => ({ ...current, isLoading: false, hasError: true }));
      });
    return () => controller.abort();
  }, [debounced]);

  return state;
}
