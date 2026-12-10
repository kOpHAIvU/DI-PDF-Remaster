import { FolderNode } from '~/services/types';

export interface FolderActionsMenuProps {
  folder: FolderNode;
  /** `button` on cards and list rows; `sidebar` is the tree's small ⋮ that shows on hover. */
  trigger?: 'button' | 'sidebar';
  className?: string;
}
