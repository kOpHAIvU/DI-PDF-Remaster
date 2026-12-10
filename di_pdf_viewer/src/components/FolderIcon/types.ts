import { FolderColor } from '~/services/types';

export interface FolderIconProps {
  /** Missing for folders that come from search suggestions: shown in the default colour. */
  color?: FolderColor;
  open?: boolean;
  className?: string;
}
