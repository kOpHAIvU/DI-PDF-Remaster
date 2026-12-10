import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { ReactNode } from 'react';

import { FolderNode, LibraryCounts } from '~/services/types';
import { FolderIndex } from '~/utils/folderTree';

export interface NavItem {
  key: string;
  href: string;
  icon: IconDefinition;
  labelKey: string;
  match: (pathname: string) => boolean;
  /** Which `/library/counts` number the sidebar shows as its badge (none for Recent). */
  countKey?: keyof LibraryCounts;
}

export interface DashBoardLayoutProps {
  children: ReactNode;
}

export interface FolderTreeItemProps {
  folder: FolderNode;
  index: FolderIndex;
  activeFolderId: string | null;
  /** Folder being dragged over, highlighted as a drop target. */
  dropTarget: string | null;
  onDropTargetChange: (folderId: string | null) => void;
}

export interface AppSidebarProps {
  /** In the viewer: no app header above it, so it runs the full height of the window. */
  fullHeight?: boolean;
}

export interface FolderFilesProps {
  folderId: string;
}
