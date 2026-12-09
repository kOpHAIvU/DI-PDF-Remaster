'use client';

import { faArrowUpFromBracket, faCloud, faFolder } from '@fortawesome/free-solid-svg-icons';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Heading,
  Icon,
  Input,
} from '@vulh/dsys';
import { ChangeEvent, DragEvent, useCallback, useRef, useState } from 'react';

import { DocsEmpty } from '~/components/DocsEmpty';
import { GuestDashboard } from '~/components/GuestDashboard';
import { UploadProcess } from '~/components/Popup/UploadProcess';
import { UploadSucess } from '~/components/Popup/UploadSucess';
import { UploadWarning } from '~/components/Popup/UploadWarning';
import { ShareDialog } from '~/components/ShareDialog';
import { StorageUsage } from '~/components/StorageUsage';
import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useTranslation } from '~/hooks/useTranslation';
import { documentService } from '~/services/documentService';
import { ACCESS } from '~/services/types';

import { DeleteFileDialog } from './components/DeleteFileDialog';
import { DocumentGrid } from './components/DocumentGrid';
import { DocumentTable } from './components/DocumentTable';
import { RecentToolbar } from './components/RecentToolbar';
import { RenameFileDialog } from './components/RenameFileDialog';
import { SelectionBar } from './components/SelectionBar';
import { useDocumentActions } from './hooks/useDocumentActions';
import { useDocumentSelection } from './hooks/useDocumentSelection';
import { useDocumentView } from './hooks/useDocumentView';
import { useGoogleDrivePicker } from './hooks/useGoogleDrivePicker';
import { usePdfUpload } from './hooks/usePdfUpload';
import { useRecentDocuments } from './hooks/useRecentDocuments';
import { useStorageUsage } from './hooks/useStorageUsage';

function DashBoard() {
  const { t } = useTranslation();
  const { sm } = useBreakpoint();
  const { goToFile } = useAppNavigate();
  const { isAuthenticated } = useAuth();

  const inputRef = useRef<HTMLInputElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const documents = useRecentDocuments(isAuthenticated);
  const { view, setView } = useDocumentView();
  const selection = useDocumentSelection(documents.rows);
  const { clear: clearSelection } = selection;
  const storage = useStorageUsage(isAuthenticated);
  const { reload: reloadDocuments } = documents;
  const { reload: reloadStorage } = storage;
  const handleUploaded = useCallback(() => {
    reloadDocuments();
    reloadStorage();
  }, [reloadDocuments, reloadStorage]);
  const { upload, showWarning, isUploading, warning, warningText, success } = usePdfUpload(handleUploaded);
  // A rename, delete or removal changes the list; a delete also frees storage. Any change ends the selection.
  const handleChanged = useCallback(() => {
    clearSelection();
    handleUploaded();
  }, [clearSelection, handleUploaded]);
  const actions = useDocumentActions(handleChanged);
  const ownedSelected = selection.selectedRows.filter((row) => row.access === ACCESS.OWNER);
  const sharedSelected = selection.selectedRows.filter((row) => row.access !== ACCESS.OWNER);
  const toggleSort = () => {
    clearSelection();
    documents.toggleSort();
  };
  const openDrivePicker = useGoogleDrivePicker({ onPicked: (file) => void upload(file), onError: showWarning });

  useInfiniteScroll(loadMoreRef, documents.loadMore, documents.hasMore);

  if (!isAuthenticated) return <GuestDashboard />;

  const openLocalPicker = () => inputRef.current?.click();

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (file) void upload(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void upload(file);
  };

  return (
    <div
      className="relative m-3 sm:m-6"
      onDragOver={handleDragOver}
      onDragEnter={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onDragEnd={handleDragLeave}
    >
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-9999 flex items-center justify-center bg-background/80 backdrop-blur-xs">
          <Heading level={2} size="xl" className="text-primary">
            {t('dashboard.dropToUpload')}
          </Heading>
        </div>
      )}

      <div className="relative mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <div className="flex min-w-0 items-center gap-3">
          <Heading level={1} size="xl">
            {t('dashboard.recentDocuments')}
          </Heading>
          <Badge variant="secondary">{t('dashboard.total', { count: documents.totalRecords })}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          {storage.usage && <StorageUsage usage={storage.usage} />}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size={sm ? 'default' : 'sm'}>
                <Icon icon={faArrowUpFromBracket} />
                {t('dashboard.defaultUpload')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[200px]">
              <DropdownMenuItem onClick={openLocalPicker}>
                <Icon icon={faFolder} />
                {t('dashboard.fromLocalFile')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={openDrivePicker}>
                <Icon icon={faCloud} />
                {t('dashboard.fromGoogleDrive')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Input ref={inputRef} accept=".pdf" id="file" type="file" onChange={handleFileChange} className="hidden" />
      </div>

      {documents.isEmpty ? (
        <DocsEmpty handleLocalClick={openLocalPicker} handleDriveClick={openDrivePicker} />
      ) : (
        <>
          {selection.isSelecting ? (
            <SelectionBar
              count={selection.selectedRows.length}
              ownedCount={ownedSelected.length}
              sharedCount={sharedSelected.length}
              isBusy={actions.isBusy}
              onDelete={() => actions.startDeleteMany(ownedSelected)}
              onRemoveFromRecent={() => actions.removeManyFromRecent(sharedSelected)}
              onClear={clearSelection}
            />
          ) : (
            <RecentToolbar isDesc={documents.isDesc} onToggleSort={toggleSort} view={view} onViewChange={setView} />
          )}
          {/* Switching view re-renders the same rows: no refetch, the scroll position stays. */}
          {view === 'grid' ? (
            <DocumentGrid
              rows={documents.rows}
              isLoading={documents.isLoading}
              isSelecting={selection.isSelecting}
              isSelected={selection.isSelected}
              onToggleSelect={selection.toggle}
              onOpen={goToFile}
              onShare={actions.startShare}
              onRename={actions.startRename}
              onDelete={actions.startDelete}
              onRemoveFromRecent={actions.removeFromRecent}
            />
          ) : (
            <DocumentTable
              rows={documents.rows}
              isLoading={documents.isLoading}
              isSelecting={selection.isSelecting}
              isSelected={selection.isSelected}
              onToggleSelect={selection.toggle}
              isDesc={documents.isDesc}
              allState={selection.allState}
              onToggleAll={selection.toggleAll}
              onOpen={goToFile}
              onShare={actions.startShare}
              onRename={actions.startRename}
              onDelete={actions.startDelete}
              onRemoveFromRecent={actions.removeFromRecent}
            />
          )}
        </>
      )}
      <div ref={loadMoreRef} className="mt-4 h-8" />

      {warning.visible && <UploadWarning text={warningText} />}
      {success.visible && <UploadSucess />}
      {isUploading && <UploadProcess />}

      {actions.sharing && (
        // Closing reloads the list (closeShare), so each saved change only has to drop the cached pages.
        <ShareDialog
          file={actions.sharing.file}
          preview={actions.sharing.preview}
          onClose={actions.closeShare}
          onChanged={documentService.invalidateRecentDocuments}
        />
      )}
      <RenameFileDialog
        row={actions.renaming}
        isBusy={actions.isBusy}
        onCancel={actions.cancelRename}
        onSubmit={(fileName) => void actions.rename(fileName)}
      />
      <DeleteFileDialog
        rows={actions.deleting}
        isBusy={actions.isBusy}
        onCancel={actions.cancelDelete}
        onConfirm={() => void actions.confirmDelete()}
      />
    </div>
  );
}

export default DashBoard;
