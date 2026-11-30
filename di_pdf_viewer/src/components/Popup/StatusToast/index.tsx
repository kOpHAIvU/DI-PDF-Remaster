import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { Alert, AlertDescription, AlertTitle, Button, Icon, Progress, Spinner } from '@vulh/dsys';
import { ReactNode } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

export type ToastVariant = 'success' | 'error' | 'progress' | 'saving';

const ALERT_VARIANT = {
  success: 'success',
  error: 'destructive',
  progress: 'info',
  saving: 'info',
} as const;

interface StatusToastProps {
  variant: ToastVariant;
  title: ReactNode;
  description?: ReactNode;
  /** 0–100; renders a progress bar under the title. */
  progress?: number;
  onClose?: () => void;
}

/** Bottom-right status toast (dsys Alert). Shared by the Popup/* components. */
export function StatusToast({ variant, title, description, progress, onClose }: StatusToastProps) {
  const { t } = useTranslation();
  const busy = variant === 'progress' || variant === 'saving';

  return (
    <Alert
      role="status"
      variant={ALERT_VARIANT[variant]}
      // Busy states show a spinner in the icon column instead of the variant's default icon.
      icon={busy ? null : undefined}
      className="animate-slide-in-right fixed right-2 bottom-2 left-2 z-10000 sm:right-4 sm:bottom-4 sm:left-auto sm:w-80 bg-card pr-10 shadow-lg has-[>[data-slot=spinner]]:grid-cols-[calc(var(--spacing)*4)_1fr] has-[>[data-slot=spinner]]:gap-x-3"
    >
      {busy && <Spinner label="" className="translate-y-0.5 text-info" />}
      <AlertTitle>{title}</AlertTitle>
      {description && <AlertDescription>{description}</AlertDescription>}
      {progress !== undefined && <Progress value={progress} className="col-start-2 mt-2" />}
      {onClose && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-2 right-2"
          aria-label={t('common.close')}
          onClick={onClose}
        >
          <Icon icon={faXmark} />
        </Button>
      )}
    </Alert>
  );
}
