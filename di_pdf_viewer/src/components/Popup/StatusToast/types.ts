import { ReactNode } from 'react';

export type ToastVariant = 'success' | 'error' | 'progress' | 'saving';

export interface StatusToastProps {
  variant: ToastVariant;
  title: ReactNode;
  description?: ReactNode;
  /** 0–100; renders a progress bar under the title. */
  progress?: number;
  onClose?: () => void;
}
