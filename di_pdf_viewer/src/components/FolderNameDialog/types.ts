export type FolderNameMode = 'create' | 'rename';

export interface FolderNameDialogProps {
  open: boolean;
  mode: FolderNameMode;
  /** The current name when renaming; the field starts with "Untitled folder" when creating. */
  initialName?: string;
  isBusy: boolean;
  errorKey: string | null;
  errorValues?: Record<string, string | number>;
  onCancel: () => void;
  onSubmit: (name: string) => void;
}
