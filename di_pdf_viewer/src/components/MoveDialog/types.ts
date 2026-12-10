import { FolderNode } from '~/services/types';

export interface MoveDialogProps {
  open: boolean;
  /** Dialog title, already translated ("Move 2 files", "Move “Finance”"). */
  title: string;
  /** The names being moved, already shortened ("a.pdf, b.pdf and 3 more"). */
  description: string;
  folders: FolderNode[];
  /** Folders being moved (they and their sub-folders can't be targets). */
  movingFolderIds: string[];
  /** Where the items are now, when they share one place (`null` = root); shown as "(current)". */
  currentParent: string | null | undefined;
  isBusy: boolean;
  onCancel: () => void;
  onMove: (targetFolderId: string | null) => void;
  /** Creates a folder under `parentId` and returns it, so it can be picked right away. */
  onCreateFolder: (name: string, parentId: string | null) => Promise<FolderNode | null>;
}

/** One visible row of the tree. `id: null` is "My documents". */
export interface TreeRow {
  id: string | null;
  name: string;
  level: number;
  hasChildren: boolean;
}
