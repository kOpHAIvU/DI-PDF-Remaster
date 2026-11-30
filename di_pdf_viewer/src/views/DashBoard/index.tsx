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
import { StorageUsage } from '~/components/StorageUsage';
import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useTranslation } from '~/hooks/useTranslation';

import { DocumentTable } from './components/DocumentTable';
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
  const storage = useStorageUsage(isAuthenticated);
  const { reload: reloadDocuments } = documents;
  const { reload: reloadStorage } = storage;
  const handleUploaded = useCallback(() => {
    reloadDocuments();
    reloadStorage();
  }, [reloadDocuments, reloadStorage]);
  const { upload, showWarning, isUploading, warning, warningText, success } = usePdfUpload(handleUploaded);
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
        <DocumentTable
          rows={documents.rows}
          isLoading={documents.isLoading}
          isDesc={documents.isDesc}
          onToggleSort={documents.toggleSort}
          onOpen={goToFile}
        />
      )}
      <div ref={loadMoreRef} className="mt-4 h-8" />

      {warning.visible && <UploadWarning onClose={warning.hide} text={warningText} />}
      {success.visible && <UploadSucess onClose={success.hide} />}
      {isUploading && <UploadProcess />}
    </div>
  );
}

export default DashBoard;
