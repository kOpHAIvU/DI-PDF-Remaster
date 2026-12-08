import { IconDefinition } from '@fortawesome/fontawesome-svg-core';

import { RecentDocument, RecentSharing } from '~/services/types';

export type DocumentView = 'grid' | 'list';

/** Row actions shared by the grid and the list. */
export interface DocumentRowActions {
  onOpen: (fileId: string) => void;
  /** Owner only. */
  onShare: (row: RecentDocument) => void;
  /** Owner only. */
  onRename: (row: RecentDocument) => void;
  /** Owner only. */
  onDelete: (row: RecentDocument) => void;
  /** Files shared with the user. */
  onRemoveFromRecent: (row: RecentDocument) => void;
}

/** Multi-select. While anything is selected, clicking a card or row toggles it instead of opening it. */
export interface DocumentSelection {
  isSelecting: boolean;
  isSelected: (fileId: string) => boolean;
  onToggleSelect: (fileId: string) => void;
}

export interface DocumentGridProps extends DocumentRowActions, DocumentSelection {
  rows: RecentDocument[];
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
  row: RecentDocument;
  isSelecting: boolean;
  isSelected: boolean;
  onToggleSelect: (fileId: string) => void;
}

export interface SelectionBarProps {
  count: number;
  /** Selected files you own: they can be deleted. */
  ownedCount: number;
  /** Selected files shared with you: they can be removed from your list. */
  sharedCount: number;
  isBusy: boolean;
  onDelete: () => void;
  onRemoveFromRecent: () => void;
  onClear: () => void;
}

export interface DocumentPreviewProps {
  src: string | null;
  /** `card`: the grid's page image; `thumb`: the list's 32×44 thumbnail. */
  variant: 'card' | 'thumb';
  className?: string;
}

export interface AccessBadgeProps {
  row: RecentDocument;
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

export interface RecentToolbarProps {
  isDesc: boolean;
  onToggleSort: () => void;
  view: DocumentView;
  onViewChange: (view: DocumentView) => void;
}

export interface DocumentActionsMenuProps extends DocumentRowActions {
  row: RecentDocument;
  isOwner: boolean;
  className?: string;
}

export interface RenameFileDialogProps {
  /** The row being renamed; the dialog is open while this is set. */
  row: RecentDocument | null;
  isBusy: boolean;
  onCancel: () => void;
  onSubmit: (fileName: string) => void;
}

export interface DeleteFileDialogProps {
  /** The files being deleted; the dialog is open while this isn't empty. */
  rows: RecentDocument[];
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}
