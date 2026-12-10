export interface NewMenuProps {
  /** The folder being shown (`null` at the top of My documents): uploads and new folders go there. */
  folderId: string | null;
  /** False in a sub-folder: folders go 2 levels deep at most. */
  canCreateFolder: boolean;
}
