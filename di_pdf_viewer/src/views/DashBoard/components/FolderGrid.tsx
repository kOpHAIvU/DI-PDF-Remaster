import { Heading, Skeleton } from '@vulh/dsys';
import { useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { SKELETON_FOLDERS } from './constants';
import { FolderCard } from './FolderCard';
import { FolderList } from './FolderList';
import { FolderGridProps } from './types';

/**
 * "Folders" heading and the folders, above the documents (design spec 6.1): cards in grid view, a compact list in list
 * view. Folders never sit under the documents table's columns, which describe files only.
 */
export function FolderGrid({ folders, isLoading, view }: FolderGridProps) {
  const { t } = useTranslation();
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  if (!isLoading && folders.length === 0) return null;

  return (
    <section aria-labelledby="folders-heading" className="mb-6">
      <Heading id="folders-heading" level={2} size="sm" className="mb-3">
        {t('nav.folders')}
      </Heading>
      {view === 'list' && folders.length > 0 ? (
        <FolderList folders={folders} />
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
          {folders.map((folder) => (
            <li key={folder.id} className="min-w-0">
              <FolderCard folder={folder} isDropTarget={dropTarget === folder.id} onDropTargetChange={setDropTarget} />
            </li>
          ))}
          {isLoading &&
            folders.length === 0 &&
            Array.from({ length: SKELETON_FOLDERS }, (_, index) => (
              <li key={index} aria-hidden>
                <Skeleton className="h-14 rounded-lg" />
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
