import { cn, Icon } from '@vulh/dsys';

import { DIALOG_ICON_TONES } from './constants';
import { DialogIconProps } from './types';

/**
 * Round icon at the top of a dialog header. dsys dialogs have no icon slot, so put this first inside
 * `DialogHeader` / `AlertDialogHeader`: centred like the header on phones, left-aligned from `sm`.
 * Decorative: the title names the dialog.
 */
export function DialogIcon({ icon, tone = 'neutral', className }: DialogIconProps) {
  return (
    <div
      className={cn(
        'mx-auto mb-1 flex size-10 shrink-0 items-center justify-center rounded-full sm:mx-0',
        DIALOG_ICON_TONES[tone],
        className,
      )}
    >
      <Icon icon={icon} size="md" />
    </div>
  );
}
