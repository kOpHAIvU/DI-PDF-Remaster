import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { ReactNode } from 'react';

import {
  FolderNode,
  LibraryItem,
  ListSort,
  ModifiedWindow,
  OwnerFilter,
  RecentSharing,
  SortOrder,
} from '~/services/types';
import { OnboardingStep } from '~/utils/onboarding';

export type DocumentView = 'grid' | 'list';

/** Row actions shared by the grid and the list. */
export interface DocumentRowActions {
  onOpen: (fileId: string) => void;
  /** Owner only. */
  onShare: (row: LibraryItem) => void;
  /** Owner only. */
  onRename: (row: LibraryItem) => void;
  /** Owner only: moves the file to Trash (Undo in the toast). */
  onTrash: (row: LibraryItem) => void;
  /** Owner only: opens Move to… */
  onMove: (row: LibraryItem) => void;
  /** Files shared with the user: removes it from their Recent list and stars. Left out where it means nothing. */
  onRemoveFromRecent?: (row: LibraryItem) => void;
  onToggleStar: (row: LibraryItem) => void;
  isStarred: (row: LibraryItem) => boolean;
}

/** Multi-select. While anything is selected, clicking a card or row toggles it instead of opening it. */
export interface DocumentSelection {
  isSelecting: boolean;
  isSelected: (fileId: string) => boolean;
  onToggleSelect: (fileId: string) => void;
}

export interface DocumentGridProps extends DocumentRowActions, DocumentSelection {
  rows: LibraryItem[];
  isLoading: boolean;
}

export interface DocumentTableProps extends DocumentGridProps {
  /** Current order, reported on the "Last opened" header (`aria-sort`). */
  isDesc: boolean;
  /** Header checkbox: every loaded row, some, or none selected. */
  allState: boolean | 'indeterminate';
  onToggleAll: () => void;
}

export interface DocumentCardProps extends DocumentRowActions {
  row: LibraryItem;
  isSelecting: boolean;
  isSelected: boolean;
  onToggleSelect: (fileId: string) => void;
}

export interface SelectionBarProps {
  count: number;
  /** Selected files you own: they can be moved or moved to Trash. */
  ownedCount: number;
  /** Selected files shared with you: they can be removed from your list (Recent only). */
  sharedCount: number;
  isBusy: boolean;
  onMove: () => void;
  onTrash: () => void;
  onRemoveFromRecent?: () => void;
  /** Merge the selected files (any role: viewers can download them anyway). */
  onMerge: () => void;
  onClear: () => void;
}

export interface StarButtonProps {
  fileName: string;
  starred: boolean;
  onToggle: () => void;
  className?: string;
}

export interface FolderCardProps {
  folder: FolderNode;
  /** Card being dragged over it. */
  isDropTarget: boolean;
  onDropTargetChange: (folderId: string | null) => void;
}

export interface FolderGridProps {
  folders: FolderNode[];
  isLoading: boolean;
  view: DocumentView;
}

export interface ListToolbarProps {
  sort: ListSort;
  order: SortOrder;
  onSortChange: (sort: ListSort, order: SortOrder) => void;
  modified?: ModifiedWindow;
  onModifiedChange?: (modified: ModifiedWindow | undefined) => void;
  owner?: OwnerFilter;
  onOwnerChange?: (owner: OwnerFilter | undefined) => void;
  /** Starred is always "most recently starred first", so it has no sort menu. */
  showSort?: boolean;
  /** The sorts the page's API supports (default: all). With one, the field is a label and only the direction changes. */
  sorts?: ListSort[];
}

export interface DocumentBrowserProps {
  rows: LibraryItem[];
  isLoading: boolean;
  /** Recent only: the "Last opened" order the table header reports. */
  isDesc?: boolean;
  view: DocumentView;
  /** Toolbar shown when nothing is selected. */
  toolbar: ReactNode;
  /** Shown instead of the list when it is loaded and empty. */
  empty: ReactNode;
  /** Recent only: files shared with you can be removed from your list. */
  allowRemoveFromRecent?: boolean;
  /** Reload the list (after a rename or a sharing change). */
  onChanged: () => void;
}

export interface DocumentPreviewProps {
  src: string | null;
  /** `card`: the grid's page image; `thumb`: the list's 32×44 thumbnail. */
  variant: 'card' | 'thumb';
  className?: string;
}

export interface AccessBadgeProps {
  row: LibraryItem;
  className?: string;
}

export interface AccessBadgeStyle {
  icon: IconDefinition;
  variant: 'default' | 'secondary' | 'outline';
  labelKey: string;
}

export interface SharingSummaryProps {
  sharing: RecentSharing;
  className?: string;
}

export interface LastOpenedProps {
  openedAt: string | null;
  /** Prefix with "Opened …" (card) instead of the bare time (list column). */
  withPrefix?: boolean;
  className?: string;
}

export interface DocumentActionsMenuProps extends DocumentRowActions {
  row: LibraryItem;
  isOwner: boolean;
  className?: string;
}

export interface RenameFileDialogProps {
  /** The row being renamed; the dialog is open while this is set. */
  row: LibraryItem | null;
  isBusy: boolean;
  onCancel: () => void;
  onSubmit: (fileName: string) => void;
}

export interface DropOverlayProps {
  label: string;
}

export interface ViewToggleProps {
  view: DocumentView;
  onViewChange: (view: DocumentView) => void;
}

export interface FolderListProps {
  folders: FolderNode[];
}

export interface FolderListRowProps {
  folder: FolderNode;
  isDropTarget: boolean;
  onDropTargetChange: (folderId: string | null) => void;
}

/** One row of the "Get set up" checklist; `onAction` is left out when the step has nothing to start from yet. */
export interface ChecklistStep {
  id: OnboardingStep;
  done: boolean;
  onAction?: () => void;
}

export interface SetupChecklistProps {
  steps: ChecklistStep[];
  doneCount: number;
  allDone: boolean;
  onHide: () => void;
}

export interface RecentEmptyProps {
  onUpload: () => void;
  onImport: () => void;
}
