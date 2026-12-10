'use client';

import { Badge, Heading } from '@vulh/dsys';
import { useEffect, useRef } from 'react';

import { DocsEmpty } from '~/components/DocsEmpty';
import { GuestDashboard } from '~/components/GuestDashboard';
import { NewMenu } from '~/components/NewMenu';
import { useAuth } from '~/contexts/AuthContext';
import { useOptionalLibrary } from '~/contexts/LibraryContext';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useTranslation } from '~/hooks/useTranslation';

import { DocumentBrowser } from './components/DocumentBrowser';
import { DropOverlay } from './components/DropOverlay';
import { ListToolbar } from './components/ListToolbar';
import { ViewToggle } from './components/ViewToggle';
import { RECENT_SORTS } from './constants';
import { useDocumentView } from './hooks/useDocumentView';
import { useFileDrop } from './hooks/useFileDrop';
import { useRecentDocuments } from './hooks/useRecentDocuments';

/** Recent (`/`): the files you opened last, yours and shared. Signed-out visitors get the guest page. */
function DashBoard() {
  const { isAuthenticated } = useAuth();
  const library = useOptionalLibrary();
  if (!isAuthenticated || !library) return <GuestDashboard />;
  return <RecentPage />;
}

function RecentPage() {
  const { t } = useTranslation();
  const library = useOptionalLibrary();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const documents = useRecentDocuments(true);
  const { view, setView } = useDocumentView();
  const { reload } = documents;
  const drop = useFileDrop((file) => library?.upload(file));
  const version = library?.version ?? 0;

  const setCurrentFolderId = library?.setCurrentFolderId;
  useEffect(() => {
    setCurrentFolderId?.(null);
  }, [setCurrentFolderId]);

  // Anything the library changed (upload, move, Trash, star) reloads the list.
  const firstVersion = useRef(version);
  useEffect(() => {
    if (version !== firstVersion.current) reload();
  }, [version, reload]);

  useInfiniteScroll(loadMoreRef, documents.loadMore, documents.hasMore);

  return (
    <div className="relative m-3 sm:m-6" {...drop.handlers}>
      {drop.isDragging && <DropOverlay label={t('dashboard.dropToUpload')} />}

      <div className="relative mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <div className="flex min-w-0 items-center gap-3">
          <Heading level={1} size="xl">
            {t('nav.recent')}
          </Heading>
          <Badge variant="secondary">{t('dashboard.total', { count: documents.totalRecords })}</Badge>
        </div>
        <div className="flex items-center gap-3">
          {/* Recent shows every folder's files, so uploads and new folders go to the top of My documents. */}
          <NewMenu folderId={null} canCreateFolder />
          <ViewToggle view={view} onViewChange={setView} />
        </div>
      </div>

      <DocumentBrowser
        rows={documents.rows}
        isLoading={documents.isLoading}
        isDesc={documents.isDesc}
        view={view}
        allowRemoveFromRecent
        onChanged={() => library?.notifyChanged()}
        toolbar={
          <ListToolbar
            sorts={RECENT_SORTS}
            sort="opened"
            order={documents.isDesc ? 'desc' : 'asc'}
            onSortChange={(_, order) => (order === 'desc') !== documents.isDesc && documents.toggleSort()}
          />
        }
        empty={
          <DocsEmpty
            handleLocalClick={() => library?.openFilePicker()}
            handleDriveClick={() => library?.openDrivePicker()}
          />
        }
      />
      <div ref={loadMoreRef} className="mt-4 h-8" />
    </div>
  );
}

export default DashBoard;
