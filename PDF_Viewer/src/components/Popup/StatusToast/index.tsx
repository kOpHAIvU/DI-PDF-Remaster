import {
  faCheckToSlot,
  faRotate,
  faSpinner,
  faTriangleExclamation,
  faXmark,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ReactNode } from 'react';

import { cn } from '~/lib/utils';

export type ToastVariant = 'success' | 'error' | 'progress' | 'saving';

const VARIANT_STYLES: Record<ToastVariant, { container: string; icon: IconDefinition; iconClass: string }> = {
  success: {
    container: 'border-[#14ae5c] bg-[#ebffee] text-[#024023]',
    icon: faCheckToSlot,
    iconClass: 'h-6 w-6 text-[#14ae5c]',
  },
  error: {
    container: 'border-destructive bg-[#fee9e7] text-[#900b09]',
    icon: faTriangleExclamation,
    iconClass: 'h-6 w-6',
  },
  progress: {
    container: 'w-[300px] border-brand bg-[#f7f4b9] text-brand-dark',
    icon: faSpinner,
    iconClass: 'h-6 w-6 animate-spin',
  },
  saving: {
    container: 'border-brand bg-[#f7f4b9] text-brand-dark',
    icon: faRotate,
    iconClass: 'h-5 w-5 animate-spin',
  },
};

interface StatusToastProps {
  variant: ToastVariant;
  title: ReactNode;
  description?: ReactNode;
  /** 0–100; renders a progress bar under the title. */
  progress?: number;
  onClose?: () => void;
}

/** Bottom-right status toast. Replaces the 7 near-identical Popup/* components' markup. */
export function StatusToast({ variant, title, description, progress, onClose }: StatusToastProps) {
  const style = VARIANT_STYLES[variant];

  return (
    <div
      role="status"
      className={cn(
        'animate-slide-in-right fixed bottom-5 right-5 z-[10000] max-w-[400px] rounded-[10px] border-2 p-3 shadow-lg',
        style.container,
      )}
    >
      <div className="flex items-center gap-2.5">
        <FontAwesomeIcon className={style.iconClass} icon={style.icon} />
        <div className="flex-1">
          <h4 className="text-[1.6rem] font-semibold">{title}</h4>
          {description && <span className="text-[1.3rem]">{description}</span>}
        </div>
        {onClose && (
          <button type="button" aria-label="Close" className="ml-3 hover:opacity-70" onClick={onClose}>
            <FontAwesomeIcon className="h-4 w-4" icon={faXmark} />
          </button>
        )}
      </div>
      {progress !== undefined && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
          <div className="h-full bg-brand transition-all duration-200 ease-out" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}
