import { SearchIn, SearchSort } from '~/services/types';

import { SearchTab } from './types';

export const ALL_IN: SearchIn[] = ['name', 'text', 'notes'];

export const SEARCH_IN_OPTIONS: { value: SearchIn; labelKey: string }[] = [
  { value: 'name', labelKey: 'filters.inNames' },
  { value: 'text', labelKey: 'filters.inText' },
  { value: 'notes', labelKey: 'filters.inNotes' },
];

export const SEARCH_SORT_OPTIONS: { value: SearchSort; labelKey: string }[] = [
  { value: 'best', labelKey: 'sort.best' },
  { value: 'modified', labelKey: 'sort.modified' },
  { value: 'name', labelKey: 'sort.name' },
];

export const MODIFIED_SELECT_OPTIONS = [
  { value: 'any', labelKey: 'filters.anyTime' },
  { value: '7d', labelKey: 'filters.last7Days' },
  { value: '30d', labelKey: 'filters.last30Days' },
  { value: 'thisYear', labelKey: 'filters.thisYear' },
] as const;

export const TABS: { value: SearchTab; labelKey: string }[] = [
  { value: 'all', labelKey: 'search.tabs.all' },
  { value: 'name', labelKey: 'search.tabs.names' },
  { value: 'text', labelKey: 'search.tabs.text' },
  { value: 'notes', labelKey: 'search.tabs.notes' },
];

/** Select value of "Everywhere" in the Location filter. */
export const EVERYWHERE = 'everywhere';

export const SKELETON_RESULTS = 5;
