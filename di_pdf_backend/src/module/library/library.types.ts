import { Types } from 'mongoose';

import { FOLDER_COLORS } from './library.constants';
import { RecentAccess, RecentDocumentItem, RecentFile } from '../recent-document/recent-document.types';

export type ListSort = 'name' | 'opened' | 'size' | 'added' | 'modified';
export type SortOrder = 'asc' | 'desc';
export type ModifiedWindow = '7d' | '30d' | '1y';
export type OwnerFilter = 'any' | 'me' | 'others';

export interface LibraryItem extends RecentDocumentItem {
  folderId: string | null;
  starred: boolean;
}

export interface LibraryList {
  items: LibraryItem[];
  totalRecords: number;
  totalPages: number;
}

export type ListFile = RecentFile & {
  folderId?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export interface ListRow {
  file: ListFile;
  access: RecentAccess;
  openedAt: Date | null | undefined;
}

export interface FolderRef {
  id: string;
  name: string;
}

export interface FolderNode extends FolderRef {
  parentId: string | null;
  fileCount: number;
  color: FolderColor;
}

export interface FolderContents extends LibraryList {
  /** `null` at the root. */
  folder: (FolderRef & { parentId: string | null; depth: number }) | null;
  /** Root → this folder's parent. */
  breadcrumbs: FolderRef[];
  /** Sub-folders, sorted by name. Sent on every page; the Dashboard shows them above the first. */
  folders: FolderNode[];
}

export interface ListQuery {
  page: number;
  limit: number;
  sort: ListSort;
  order: SortOrder;
  modified?: ModifiedWindow;
  owner?: OwnerFilter;
}

/** What moving files and folders changed, so the caller can re-index the files. */
export interface MoveResult {
  movedFileIds: string[];
  movedFolderIds: string[];
  target: FolderRef | null;
}

export type FolderColor = (typeof FOLDER_COLORS)[number];

export interface FolderLike {
  _id: Types.ObjectId;
  name: string;
  color?: FolderColor;
  ownerId: Types.ObjectId;
  parentId: Types.ObjectId | null;
  ancestors: Types.ObjectId[];
  trashedAt: Date | null;
}

/** `GET /library/counts`: one number per sidebar page (Recent has none). */
export interface LibraryCounts {
  myFiles: number;
  shared: number;
  starred: number;
  trash: number;
}
