import { FolderNode, SearchFilters, SearchIn, SearchResultItem } from '~/services/types';

export type SearchTab = 'all' | SearchIn;

export interface SearchFiltersPanelProps {
  filters: SearchFilters;
  ownerCounts: { me: number; others: number } | null;
  folders: FolderNode[];
  onChange: (changes: Partial<SearchFilters>) => void;
}

export interface SearchResultRowProps {
  item: SearchResultItem;
  q: string;
  meId: string | undefined;
}

export interface SearchResultsState {
  items: SearchResultItem[];
  total: number;
  counts: { names: number; text: number; notes: number; owner: { me: number; others: number } } | null;
  didYouMean: string | null;
  degraded: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: unknown;
  hasMore: boolean;
  loadMore: () => void;
  retry: () => void;
}

export interface SearchQueryFormProps {
  /** The query in the URL; the form starts from it. */
  q: string;
  onSubmit: (q: string) => void;
}
