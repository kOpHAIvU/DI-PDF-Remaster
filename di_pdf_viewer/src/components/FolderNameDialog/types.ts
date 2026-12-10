export type FolderNameMode = 'create' | 'rename';

export interface FolderNameDialogProps {
  open: boolean;
  mode: FolderNameMode;
  /** The current name when renaming; the field starts with "Untitled folder" when creating. */
  initialName?: string;
  isBusy: boolean;
  /** i18n key of the error under the field, if the last attempt failed. */
  errorKey: string | null;
  /** Values for the error message (`name`, `max`). */
  errorValues?: Record<string, string | number>;
  onCancel: () => void;
  onSubmit: (name: string) => void;
}
