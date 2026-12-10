'use client';

import { faFolderOpen, faFolderPlus, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Heading,
  Icon,
} from '@vulh/dsys';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import { NewMenu } from '~/components/NewMenu';
import { MAX_FOLDER_DEPTH } from '~/constants/organize';
import { ROUTES } from '~/constants/routes';
import { useLibrary } from '~/contexts/LibraryContext';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useLibraryList } from '~/hooks/useLibraryList';
import { useListOptions } from '~/hooks/useListOptions';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { FOLDER_ERROR } from '~/services/constants';
import { libraryService } from '~/services/libraryService';
import { DocumentBrowser } from '~/views/DashBoard/components/DocumentBrowser';
import { DropOverlay } from '~/views/DashBoard/components/DropOverlay';
import { FolderGrid } from '~/views/DashBoard/components/FolderGrid';
import { ListToolbar } from '~/views/DashBoard/components/ListToolbar';
import { UploadMenu } from '~/views/DashBoard/components/UploadMenu';
import { ViewToggle } from '~/views/DashBoard/components/ViewToggle';
import { useDocumentView } from '~/views/DashBoard/hooks/useDocumentView';
import { useFileDrop } from '~/views/DashBoard/hooks/useFileDrop';

import { FilesBreadcrumb } from './FilesBreadcrumb';
import { FilesViewProps, FolderMeta } from './types';

/** My documents (`/files`) and a folder (`/files/<id>`): sub-folders, then your files in it (design spec 6.1). */
export function FilesView({ folderId }: FilesViewProps) {
  const { t } = useTranslation();
  const library = useLibrary();
  const { setCurrentFolderId } = library;
  const options = useListOptions('name');
  const { view, setView } = useDocumentView();
  const [meta, setMeta] = useState<FolderMeta | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const drop = useFileDrop(library.upload);

  useEffect(() => {
    setCurrentFolderId(folderId);
    return () => setCurrentFolderId(null);
  }, [folderId, setCurrentFolderId]);

  const { query } = options;
  const load = useCallback(
    async (page: number) => {
      const result = await libraryService.getFolderContents(folderId, query(page));
      if (page === 1) setMeta({ folder: result.folder, breadcrumbs: result.breadcrumbs, folders: result.folders });
      return result.page;
    },
    [folderId, query],
  );
  const list = useLibraryList(load, `${folderId ?? 'root'}:${options.key}`);
  useInfiniteScroll(loadMoreRef, list.loadMore, list.hasMore);

  const notFound = list.error instanceof ApiError && list.error.message === FOLDER_ERROR.NOT_FOUND;
  if (notFound) {
    return (
      <Empty className="m-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon={faFolderOpen} />
          </EmptyMedia>
          <EmptyTitle>{t('folder.notFound')}</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href={ROUTES.FILES}>{t('folder.backToMyFiles')}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const folders = meta?.folders ?? [];
  const title = meta?.folder?.name ?? (folderId ? '' : t('nav.myFiles'));
  const canNest = (meta?.folder?.depth ?? 0) < MAX_FOLDER_DEPTH;
  const isEmpty = !list.isLoading && list.rows.length === 0 && folders.length === 0;

  return (
    <div className="relative m-3 sm:m-6" {...drop.handlers}>
      {drop.isDragging && (
        <DropOverlay
          label={
            meta?.folder ? t('dashboard.dropToUploadHere', { name: meta.folder.name }) : t('dashboard.dropToUpload')
          }
        />
      )}

      <div className="mb-4 flex flex-col gap-2 sm:mb-6">
        {meta?.folder && <FilesBreadcrumb ancestors={meta.breadcrumbs} current={meta.folder.name} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Heading level={1} size="xl" className="truncate">
              {title}
            </Heading>
            {meta && (
              <Badge variant="secondary">
                {t('folder.count', {
                  folders: t('folder.folders', { count: folders.length }),
                  files: t('folder.files', { count: list.totalRecords }),
                })}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3">
            <NewMenu folderId={folderId} canCreateFolder={canNest} />
            <ViewToggle view={view} onViewChange={setView} />
          </div>
        </div>
      </div>

      {list.error && !notFound ? (
        <Alert variant="destructive">
          <Icon icon={faTriangleExclamation} />
          <AlertDescription className="flex items-center justify-between gap-3">
            {t('files.error')}
            <Button size="sm" variant="outline" onClick={list.reload}>
              {t('common.tryAgain')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Folders above the documents: cards in grid view, a compact list in list view. */}
          <FolderGrid folders={folders} isLoading={list.isLoading && !meta} view={view} />
          {isEmpty ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon icon={faFolderOpen} />
                </EmptyMedia>
                <EmptyTitle>{folderId ? t('folder.empty.title') : t('files.empty.title')}</EmptyTitle>
                <EmptyDescription>
                  {folderId ? t('folder.empty.description') : t('files.empty.description')}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="flex-row justify-center">
                <UploadMenu />
                {canNest && (
                  <Button variant="outline" onClick={() => library.openNewFolder(folderId)}>
                    <Icon icon={faFolderPlus} />
                    {t('folder.new')}
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          ) : (
            (list.isLoading || list.rows.length > 0) && (
              <section aria-labelledby={folders.length > 0 ? 'files-heading' : undefined}>
                {folders.length > 0 && (
                  <Heading id="files-heading" level={2} size="sm" className="mb-3">
                    {t('files.heading')}
                  </Heading>
                )}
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
                  empty={null}
                />
              </section>
            )
          )}
        </>
      )}
      <div ref={loadMoreRef} className="mt-4 h-8" />
    </div>
  );
}
