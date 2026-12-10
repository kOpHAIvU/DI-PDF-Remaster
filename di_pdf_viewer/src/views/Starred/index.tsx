'use client';

import { faStar } from '@fortawesome/free-solid-svg-icons';
import { Badge, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Heading, Icon } from '@vulh/dsys';
import { useCallback, useRef } from 'react';

import { useLibrary } from '~/contexts/LibraryContext';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useLibraryList } from '~/hooks/useLibraryList';
import { useListOptions } from '~/hooks/useListOptions';
import { useTranslation } from '~/hooks/useTranslation';
import { libraryService } from '~/services/libraryService';
import { DocumentBrowser } from '~/views/DashBoard/components/DocumentBrowser';
import { ListToolbar } from '~/views/DashBoard/components/ListToolbar';
import { ViewToggle } from '~/views/DashBoard/components/ViewToggle';
import { useDocumentView } from '~/views/DashBoard/hooks/useDocumentView';

/** Starred (`/starred`): files you starred, yours or shared, most recently starred first. */
export function StarredView() {
  const { t } = useTranslation();
  const library = useLibrary();
  const options = useListOptions('opened');
  const { view, setView } = useDocumentView();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const { query } = options;
  const load = useCallback((page: number) => libraryService.getStarred(query(page)), [query]);
  const list = useLibraryList(load, options.key);
  useInfiniteScroll(loadMoreRef, list.loadMore, list.hasMore);
  // Unstarring here takes the file off the page once the list reloads.
  const rows = list.rows.filter((row) => library.isStarred(row));

  return (
    <div className="m-3 sm:m-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <div className="flex min-w-0 items-center gap-3">
          <Heading level={1} size="xl">
            {t('nav.starred')}
          </Heading>
          <Badge variant="secondary">
            {t('dashboard.total', { count: list.totalRecords - (list.rows.length - rows.length) })}
          </Badge>
        </div>
        <ViewToggle view={view} onViewChange={setView} />
      </div>
      <DocumentBrowser
        rows={rows}
        isLoading={list.isLoading}
        view={view}
        onChanged={library.notifyChanged}
        toolbar={
          <ListToolbar
            sort={options.sort}
            order={options.order}
            onSortChange={options.setSort}
            owner={options.owner}
            onOwnerChange={options.setOwner}
            showSort={false}
          />
        }
        empty={
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon icon={faStar} />
              </EmptyMedia>
              <EmptyTitle>{t('starred.empty.title')}</EmptyTitle>
              <EmptyDescription>{t('starred.empty.description')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />
      <div ref={loadMoreRef} className="mt-4 h-8" />
    </div>
  );
}
