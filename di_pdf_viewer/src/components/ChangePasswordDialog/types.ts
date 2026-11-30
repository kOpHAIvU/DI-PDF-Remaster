export interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
}

export interface ChangePasswordForm {
  current: string;
  next: string;
  confirm: string;
}

/** i18n keys of the errors shown under each field. */
export type ChangePasswordErrors = Partial<Record<keyof ChangePasswordForm, string | null>>;
