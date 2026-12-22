export interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
}

export interface ChangePasswordForm {
  current: string;
  next: string;
  confirm: string;
}

export type ChangePasswordErrors = Partial<Record<keyof ChangePasswordForm, string | null>>;
