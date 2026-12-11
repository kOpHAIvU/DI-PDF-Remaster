'use client';

import { faCircleInfo, faMagnifyingGlass, faSliders } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  Button,
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Heading,
  Icon,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Spinner,
  Tabs,
  TabsList,
  TabsTrigger,
  Text,
} from '@vulh/dsys';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import { MAX_SEARCH_RESULTS } from '~/constants/organize';
import { ROUTES } from '~/constants/routes';
import { useAuth } from '~/contexts/AuthContext';
import { useLibrary } from '~/contexts/LibraryContext';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useSearchParamsState } from '~/hooks/useSearchParamsState';
import { useTranslation } from '~/hooks/useTranslation';
import { OwnerFilter, SearchFilters, SearchIn, SearchSort } from '~/services/types';
import { saveRecentSearch } from '~/utils/recentSearches';

import { ALL_IN, SEARCH_SORT_OPTIONS, SKELETON_RESULTS, TABS } from './constants';
import { SearchFiltersPanel } from './SearchFiltersPanel';
import { SearchQueryForm } from './SearchQueryForm';
import { SearchResultRow } from './SearchResultRow';
import { SearchTab } from './types';
import { useSearchResults } from './useSearchResults';

/** Reads the filters from the URL (`/search?q=…&in=…&owner=…`), so results can be bookmarked and Back works. */
function useFiltersFromUrl() {
  const [params, setParams] = useSearchParamsState();
  const filters = useMemo<SearchFilters>(() => {
    const inParam = (params.get('in') ?? '')
      .split(',')
      .filter((item): item is SearchIn => ALL_IN.includes(item as SearchIn));
    const owner = params.get('owner');
    const sort = params.get('sort');
    const modified = params.get('modified');
    return {
      q: params.get('q') ?? '',
      in: inParam.length ? inParam : ALL_IN,
      owner: owner === 'me' || owner === 'others' ? owner : 'any',
      modified: modified === '7d' || modified === '30d' || modified === 'thisYear' ? modified : undefined,
      folderId: params.get('folderId') ?? undefined,
      starred: params.get('starred') === '1',
      sort: SEARCH_SORT_OPTIONS.some((option) => option.value === sort) ? (sort as SearchSort) : 'best',
    };
  }, [params]);

  const update = (changes: Partial<SearchFilters>) => {
    const next = { ...filters, ...changes };
    setParams({
      q: next.q,
      in: next.in.length === ALL_IN.length ? undefined : next.in.join(','),
      owner: next.owner === 'any' ? undefined : next.owner,
      modified: next.modified,
      folderId: next.folderId,
      starred: next.starred ? '1' : undefined,
      sort: next.sort === 'best' ? undefined : next.sort,
    });
  };

  return { filters, update, key: params.toString() };
}

/** Search results (`/search`, design spec 6.3): filters on the left (a drawer on phones), tabs, results. */
export function SearchView() {
  const { t, i18n } = useTranslation();
  const { md } = useBreakpoint();
  const { profile } = useAuth();
  const library = useLibrary();
  const { filters, update, key } = useFiltersFromUrl();
  const results = useSearchResults(filters, key);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  useInfiniteScroll(loadMoreRef, results.loadMore, results.hasMore);

  const { setCurrentFolderId } = library;
  useEffect(() => {
    setCurrentFolderId(null);
  }, [setCurrentFolderId]);

  useEffect(() => {
    if (filters.q) saveRecentSearch(profile?._id, filters.q);
  }, [filters.q, profile?._id]);

  const { setSearchQuery } = library;
  useEffect(() => {
    setSearchQuery(filters.q);
    return () => setSearchQuery('');
  }, [filters.q, setSearchQuery]);

  const tab: SearchTab = filters.in.length === 1 ? filters.in[0] : 'all';
  const tabCount = (value: SearchTab) => {
    if (!results.counts) return null;
    if (value === 'all') return results.counts.owner.me + results.counts.owner.others;
    return { name: results.counts.names, text: results.counts.text, notes: results.counts.notes }[value];
  };
  const activeFilters =
    (filters.owner !== 'any' ? 1 : 0) +
    (filters.modified ? 1 : 0) +
    (filters.folderId ? 1 : 0) +
    (filters.starred ? 1 : 0) +
    (filters.in.length !== ALL_IN.length ? 1 : 0);
  const clearFilters = () =>
    update({ in: ALL_IN, owner: 'any' as OwnerFilter, modified: undefined, folderId: undefined, starred: false });
  const totalLabel =
    results.total >= MAX_SEARCH_RESULTS
      ? t('search.resultsCapped', { count: MAX_SEARCH_RESULTS, max: MAX_SEARCH_RESULTS.toLocaleString(i18n.language) })
      : t('search.results', { count: results.total, q: filters.q });

  // `key`: a new query from the header or a recent search refills the field.
  const queryForm = <SearchQueryForm key={filters.q} q={filters.q} onSubmit={(q) => update({ q })} />;

  if (!filters.q) {
    return (
      <div className="p-3 sm:p-6">
        {queryForm}
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={faMagnifyingGlass} />
            </EmptyMedia>
            <EmptyTitle>{t('search.start.title')}</EmptyTitle>
            <EmptyDescription>{t('search.start.description')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const renderBody = () => {
    if (results.error) {
      return (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            {t('search.error')}
            <Button size="sm" variant="outline" onClick={results.retry}>
              {t('common.tryAgain')}
            </Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (results.isLoading) {
      return (
        <ul aria-busy className="flex flex-col">
          {Array.from({ length: SKELETON_RESULTS }, (_, index) => (
            <li key={index} className="flex gap-4 border-t py-4 first:border-t-0" aria-hidden>
              <Skeleton className="hidden h-[68px] w-[52px] sm:block" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </li>
          ))}
        </ul>
      );
    }
    if (results.items.length === 0) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={faMagnifyingGlass} />
            </EmptyMedia>
            <EmptyTitle>{t('search.noResults.title', { q: filters.q })}</EmptyTitle>
            {results.didYouMean && (
              <EmptyDescription>
                {t('search.didYouMeanPrefix')}{' '}
                <Link href={`${ROUTES.SEARCH}?q=${encodeURIComponent(results.didYouMean)}`} className="underline">
                  {results.didYouMean}
                </Link>
                ?
              </EmptyDescription>
            )}
          </EmptyHeader>
          {activeFilters > 0 && (
            <EmptyContent>
              <Button variant="outline" onClick={clearFilters}>
                {t('filters.clear')}
              </Button>
            </EmptyContent>
          )}
        </Empty>
      );
    }
    return (
      <ol className="flex flex-col">
        {results.items.map((item) => (
          <SearchResultRow key={item.fileId} item={item} q={filters.q} meId={profile?._id} />
        ))}
      </ol>
    );
  };
  const body = renderBody();

  const panel = (
    <SearchFiltersPanel
      filters={filters}
      ownerCounts={results.counts?.owner ?? null}
      folders={library.folders}
      onChange={update}
    />
  );

  return (
    <div className="flex min-h-full">
      {md && (
        <aside aria-label={t('search.filters')} className="w-64 shrink-0 border-r p-6">
          {panel}
        </aside>
      )}

      <div className="min-w-0 flex-1 p-3 sm:p-6">
        {queryForm}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          {results.isLoading ? (
            <Skeleton className="h-7 w-64" />
          ) : (
            <Heading level={1} size="xl" className="min-w-0 break-words">
              {totalLabel}
            </Heading>
          )}
          <Select value={filters.sort} onValueChange={(value) => update({ sort: value as SearchSort })}>
            <SelectTrigger className="w-44" aria-label={t('sort.label')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {SEARCH_SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {activeFilters > 0 && md && (
          <Text size="sm" variant="muted" className="mb-3">
            {t('filters.active', { count: activeFilters })}{' '}
            <Button variant="link" size="sm" className="h-auto p-0" onClick={clearFilters}>
              {t('filters.clear')}
            </Button>
          </Text>
        )}

        {/* Phones: one row of chips that scrolls sideways; Filters opens the drawer. */}
        <div className="mb-3 flex items-center gap-2 overflow-x-auto pb-1">
          {!md && (
            <Button variant="outline" size="sm" className="shrink-0 rounded-full" onClick={() => setDrawerOpen(true)}>
              <Icon icon={faSliders} />
              {activeFilters > 0 ? t('filters.button', { count: activeFilters }) : t('search.filters')}
            </Button>
          )}
          <Tabs value={tab} onValueChange={(value) => update({ in: value === 'all' ? ALL_IN : [value as SearchIn] })}>
            <TabsList>
              {TABS.map((item) => {
                const count = tabCount(item.value);
                return (
                  <TabsTrigger key={item.value} value={item.value}>
                    {t(item.labelKey)}
                    {count !== null && <span className="ml-1 text-xs text-muted-foreground">{count}</span>}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>

        {results.degraded && (
          <Alert className="mb-3">
            <Icon icon={faCircleInfo} />
            <AlertDescription>{t('search.degraded')}</AlertDescription>
          </Alert>
        )}

        {body}

        {results.isLoadingMore && (
          <div className="flex items-center justify-center gap-2 py-4" role="status">
            <Spinner label="" />
            <Text size="sm" variant="muted">
              {t('search.loadingMore')}
            </Text>
          </div>
        )}
        {!results.hasMore && results.total >= MAX_SEARCH_RESULTS && (
          <Text size="sm" variant="muted" className="py-4 text-center">
            {t('search.refine')}
          </Text>
        )}
        <div ref={loadMoreRef} className="h-8" />
      </div>

      {!md && (
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{t('search.filters')}</DrawerTitle>
            </DrawerHeader>
            <div className="overflow-y-auto px-4">{panel}</div>
            <DrawerFooter>
              <Button onClick={() => setDrawerOpen(false)}>{t('search.showResults', { count: results.total })}</Button>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      )}
    </div>
  );
}
