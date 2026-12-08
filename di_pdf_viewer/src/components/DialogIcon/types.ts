import { IconDefinition } from '@fortawesome/fontawesome-svg-core';

export type DialogIconTone = 'neutral' | 'primary' | 'destructive';

export interface DialogIconProps {
  icon: IconDefinition;
  /** `destructive` for irreversible actions, `primary` for sharing/info, `neutral` otherwise. */
  tone?: DialogIconTone;
  className?: string;
}
