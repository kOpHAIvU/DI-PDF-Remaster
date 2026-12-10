import { faFilePdf } from '@fortawesome/free-regular-svg-icons';
import { Icon, SidebarMenuSkeleton, SidebarMenuSubButton, SidebarMenuSubItem } from '@vulh/dsys';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { SIDEBAR_FOLDER_FILES } from '~/constants/organize';
import { ROUTES } from '~/constants/routes';
import { useLibrary } from '~/contexts/LibraryContext';
import { useTranslation } from '~/hooks/useTranslation';
import { libraryService } from '~/services/libraryService';
import { LibraryPage } from '~/services/types';

import { FolderFilesProps } from './types';

/**
 * The files directly inside a folder, listed under it in the sidebar tree. Mounted only while the folder is
 * expanded, so it loads on first open, and again after any library change.
 */
export function FolderFiles({ folderId }: FolderFilesProps) {
  const { t } = useTranslation();
  const { version } = useLibrary();
  const pathname = usePathname();
  const [page, setPage] = useState<LibraryPage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    libraryService
      .getFolderContents(folderId, { page: 1, limit: SIDEBAR_FOLDER_FILES, sort: 'name', order: 'asc' })
      .then((contents) => {
        if (cancelled) return;
        setPage(contents.page);
        setFailed(false);
      })
      .catch((error: unknown) => {
        console.error('Get folder files error:', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [folderId, version]);

  if (failed && !page) {
    return (
      <SidebarMenuSubItem>
        <span className="px-2 text-xs text-muted-foreground">{t('folder.filesFailed')}</span>
      </SidebarMenuSubItem>
    );
  }

  if (!page) {
    return (
      <SidebarMenuSubItem>
        <SidebarMenuSkeleton showIcon />
      </SidebarMenuSubItem>
    );
  }

  return (
    <>
      {page.rows.map((file) => {
        const href = ROUTES.FILE.detail(file.fileId);
        return (
          <SidebarMenuSubItem key={file.fileId}>
            <SidebarMenuSubButton asChild isActive={pathname === href} title={file.fileName}>
              <Link href={href}>
                <Icon icon={faFilePdf} className="text-muted-foreground" />
                <span className="truncate">{file.fileName}</span>
              </Link>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        );
      })}
      {page.totalRecords > page.rows.length && (
        <SidebarMenuSubItem>
          <SidebarMenuSubButton asChild>
            <Link href={ROUTES.FOLDER(folderId)} className="text-muted-foreground">
              <span>{t('folder.viewAllFiles', { count: page.totalRecords })}</span>
            </Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      )}
    </>
  );
}
