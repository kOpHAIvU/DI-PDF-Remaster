'use client';

import { faUserGroup } from '@fortawesome/free-solid-svg-icons';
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

/** Shared with me (`/shared`): files other people shared with you; the owner shows on each card. */
export function SharedView() {
  const { t } = useTranslation();
  const library = useLibrary();
  const options = useListOptions('opened');
  const { view, setView } = useDocumentView();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const { query } = options;
  const load = useCallback((page: number) => libraryService.getShared(query(page)), [query]);
  const list = useLibraryList(load, options.key);
  useInfiniteScroll(loadMoreRef, list.loadMore, list.hasMore);

  return (
    <div className="m-3 sm:m-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <div className="flex min-w-0 items-center gap-3">
          <Heading level={1} size="xl">
            {t('nav.sharedWithMe')}
          </Heading>
          <Badge variant="secondary">{t('dashboard.total', { count: list.totalRecords })}</Badge>
        </div>
        <ViewToggle view={view} onViewChange={setView} />
      </div>
      <DocumentBrowser
        rows={list.rows}
        isLoading={list.isLoading}
        view={view}
        onChanged={library.notifyChanged}
        toolbar={
          <ListToolbar
            sort={options.sort}
            order={options.order}
            onSortChange={options.setSort}
            modified={options.modified}
            onModifiedChange={options.setModified}
          />
        }
        empty={
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon icon={faUserGroup} />
              </EmptyMedia>
              <EmptyTitle>{t('shared.empty.title')}</EmptyTitle>
              <EmptyDescription>{t('shared.empty.description')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />
      <div ref={loadMoreRef} className="mt-4 h-8" />
    </div>
  );
}
