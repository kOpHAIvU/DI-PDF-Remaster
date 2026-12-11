'use client';

import { Badge, Heading } from '@vulh/dsys';
import { useEffect, useRef } from 'react';

import { GuestHome } from '~/components/GuestHome';
import { NewMenu } from '~/components/NewMenu';
import { ShareDialog } from '~/components/ShareDialog';
import { useAuth } from '~/contexts/AuthContext';
import { useLibrary, useOptionalLibrary } from '~/contexts/LibraryContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useTranslation } from '~/hooks/useTranslation';
import { libraryService } from '~/services/libraryService';
import { ACCESS } from '~/services/types';

import { DocumentBrowser } from './components/DocumentBrowser';
import { DropOverlay } from './components/DropOverlay';
import { ListToolbar } from './components/ListToolbar';
import { RecentEmpty } from './components/RecentEmpty';
import { SetupChecklist } from './components/SetupChecklist';
import { ViewToggle } from './components/ViewToggle';
import { RECENT_SORTS } from './constants';
import { useDocumentActions } from './hooks/useDocumentActions';
import { useDocumentView } from './hooks/useDocumentView';
import { useFileDrop } from './hooks/useFileDrop';
import { useOnboarding } from './hooks/useOnboarding';
import { useRecentDocuments } from './hooks/useRecentDocuments';

/** Recent (`/`): the files you opened last, yours and shared. Signed-out visitors get the guest home. */
function DashBoard() {
  const { isAuthenticated } = useAuth();
  const library = useOptionalLibrary();
  if (!isAuthenticated || !library) return <GuestHome />;
  return <RecentPage />;
}

function RecentPage() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const library = useLibrary();
  const { goToFile } = useAppNavigate();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const documents = useRecentDocuments(true);
  const { view, setView } = useDocumentView();
  const { reload } = documents;
  const drop = useFileDrop((file) => library.upload(file));
  const { version, notifyChanged } = library;
  const onboarding = useOnboarding(documents.rows, documents.isLoading);
  // The checklist's "Share a file" opens the same share dialog as a card's menu.
  const shareActions = useDocumentActions(notifyChanged);
  const isEmpty = !documents.isLoading && documents.rows.length === 0;
  const latest = documents.rows.at(0);
  const latestOwned = documents.rows.find((row) => row.access === ACCESS.OWNER);
  const stepActions = {
    upload: library.openFilePicker,
    markup: latest && (() => goToFile(latest.fileId)),
    folder: () => library.openNewFolder(null),
    search: () => library.setSearchOpen(true),
    share: latestOwned && (() => shareActions.startShare(latestOwned)),
  };

  const { setCurrentFolderId } = library;
  useEffect(() => {
    setCurrentFolderId(null);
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
            {isEmpty && profile?.fullName ? t('onboarding.welcome', { name: profile.fullName }) : t('nav.recent')}
          </Heading>
          {!isEmpty && <Badge variant="secondary">{t('dashboard.total', { count: documents.totalRecords })}</Badge>}
        </div>
        <div className="flex items-center gap-3">
          {/* Recent shows every folder's files, so uploads and new folders go to the top of My documents. */}
          <NewMenu folderId={null} canCreateFolder />
          <ViewToggle view={view} onViewChange={setView} />
        </div>
      </div>

      {onboarding.visible && (
        <div className="mb-4 sm:mb-6">
          <SetupChecklist
            steps={onboarding.steps.map((step) => ({ ...step, onAction: stepActions[step.id] || undefined }))}
            doneCount={onboarding.doneCount}
            allDone={onboarding.allDone}
            onHide={onboarding.hide}
          />
        </div>
      )}

      <DocumentBrowser
        rows={documents.rows}
        isLoading={documents.isLoading}
        isDesc={documents.isDesc}
        view={view}
        allowRemoveFromRecent
        onChanged={notifyChanged}
        toolbar={
          <ListToolbar
            sorts={RECENT_SORTS}
            sort="opened"
            order={documents.isDesc ? 'desc' : 'asc'}
            onSortChange={(_, order) => (order === 'desc') !== documents.isDesc && documents.toggleSort()}
          />
        }
        empty={<RecentEmpty onUpload={library.openFilePicker} onImport={library.openDrivePicker} />}
      />
      <div ref={loadMoreRef} className="mt-4 h-8" />

      {shareActions.sharing && (
        <ShareDialog
          file={shareActions.sharing.file}
          preview={shareActions.sharing.preview}
          onClose={shareActions.closeShare}
          onChanged={libraryService.invalidateLists}
        />
      )}
    </div>
  );
}

export default DashBoard;
