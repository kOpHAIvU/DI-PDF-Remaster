import { RecentDocument } from '~/services/types';

export interface DocumentTableProps {
  rows: RecentDocument[];
  isLoading: boolean;
  isDesc: boolean;
  onToggleSort: () => void;
  onOpen: (fileId: string) => void;
  /** Owner only. */
  onRename: (row: RecentDocument) => void;
  /** Owner only. */
  onDelete: (row: RecentDocument) => void;
  /** Files shared with the user. */
  onRemoveFromRecent: (row: RecentDocument) => void;
}

export interface DocumentActionsMenuProps {
  row: RecentDocument;
  isOwner: boolean;
  onOpen: (fileId: string) => void;
  onRename: (row: RecentDocument) => void;
  onDelete: (row: RecentDocument) => void;
  onRemoveFromRecent: (row: RecentDocument) => void;
}

export interface RenameFileDialogProps {
  /** The row being renamed; the dialog is open while this is set. */
  row: RecentDocument | null;
  isBusy: boolean;
  onCancel: () => void;
  onSubmit: (fileName: string) => void;
}

export interface DeleteFileDialogProps {
  /** The row being deleted; the dialog is open while this is set. */
  row: RecentDocument | null;
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}
