import { apiRequest } from './apiClient';
import { SearchFilters, SearchResponse, SuggestResponse } from './types';

/** `this year` is sent as the 1-year window; the API has no calendar filter. */
const modifiedParam = (modified: SearchFilters['modified']) => (modified === 'thisYear' ? '1y' : modified);

export const searchService = {
  search: async (filters: SearchFilters, cursor: string | null, signal?: AbortSignal) =>
    (
      await apiRequest<SearchResponse>('/search', {
        query: {
          q: filters.q,
          in: filters.in.join(','),
          owner: filters.owner,
          modified: modifiedParam(filters.modified),
          folderId: filters.folderId,
          starred: filters.starred || undefined,
          sort: filters.sort,
          cursor: cursor ?? undefined,
        },
        signal,
      })
    ).data,

  suggest: async (q: string, signal?: AbortSignal) =>
    (await apiRequest<SuggestResponse>('/search/suggest', { query: { q }, signal })).data,
};
