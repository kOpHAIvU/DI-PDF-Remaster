import { faArrowUpFromBracket, faCloud, faFolder } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ChangeEvent, DragEvent, useRef, useState } from 'react';

import { DocsEmpty } from '~/components/DocsEmpty';
import { GuestDashboard } from '~/components/GuestDashboard';
import { UploadProcess } from '~/components/Popup/UploadProcess';
import { UploadSucess } from '~/components/Popup/UploadSucess';
import { UploadWarning } from '~/components/Popup/UploadWarning';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useInfiniteScroll } from '~/hooks/useInfiniteScroll';
import { useTranslation } from '~/hooks/useTranslation';

import { DocumentTable } from './components/DocumentTable';
import { useGoogleDrivePicker } from './hooks/useGoogleDrivePicker';
import { usePdfUpload } from './hooks/usePdfUpload';
import { useRecentDocuments } from './hooks/useRecentDocuments';

function DashBoard() {
  const { t } = useTranslation();
  const { goToFile } = useAppNavigate();
  const { isAuthenticated } = useAuth();

  const inputRef = useRef<HTMLInputElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const documents = useRecentDocuments(isAuthenticated);
  const { upload, showWarning, isUploading, warning, warningText, success } = usePdfUpload(documents.reload);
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
      className="relative m-5"
      onDragOver={handleDragOver}
      onDragEnter={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onDragEnd={handleDragLeave}
    >
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center bg-gray-500/50">
          <p className="text-2xl font-bold text-white">{t('dashboard.dropToUpload')}</p>
        </div>
      )}

      <div className="relative mb-5 flex items-center justify-between">
        <div className="flex min-w-[295px] items-center gap-2.5">
          <h1 className="border-r border-gray-400 pr-2.5 text-[2.2rem]">{t('dashboard.recentDocuments')}</h1>
          <span className="text-[1.8rem] text-gray-500">{t('dashboard.total', { count: documents.totalRecords })}</span>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="gap-1.5 bg-[#fcd965] text-[1.4rem] text-black hover:bg-[#f5c731]">
              <FontAwesomeIcon icon={faArrowUpFromBracket} />
              {t('dashboard.defaultUpload')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[200px]">
            <DropdownMenuItem onClick={openLocalPicker}>
              <FontAwesomeIcon icon={faFolder} />
              {t('dashboard.fromLocalFile')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={openDrivePicker}>
              <FontAwesomeIcon icon={faCloud} />
              {t('dashboard.fromGoogleDrive')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <input ref={inputRef} accept=".pdf" id="file" type="file" onChange={handleFileChange} className="hidden" />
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
      <div ref={loadMoreRef} className="mt-2.5 h-5" />

      {warning.visible && <UploadWarning onClose={warning.hide} text={warningText} />}
      {success.visible && <UploadSucess onClose={success.hide} />}
      {isUploading && <UploadProcess />}
    </div>
  );
}

export default DashBoard;
