import { faFolder, faFolderOpen } from '@fortawesome/free-solid-svg-icons';
import { cn, Icon } from '@vulh/dsys';

import { FOLDER_COLOR_CLASS } from '~/constants/organize';

import { FolderIconProps } from './types';

/** A folder glyph in the folder's own colour (a dsys token, so it follows light and dark). Decorative. */
export function FolderIcon({ color, open = false, className }: FolderIconProps) {
  return (
    <Icon
      icon={open ? faFolderOpen : faFolder}
      aria-hidden
      className={cn(FOLDER_COLOR_CLASS[color ?? 'default'], className)}
    />
  );
}
