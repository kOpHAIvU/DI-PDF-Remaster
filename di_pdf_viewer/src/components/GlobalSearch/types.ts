import { SuggestFile, SuggestFolder } from '~/services/types';

export interface SuggestionsState {
  files: SuggestFile[];
  folders: SuggestFolder[];
  isLoading: boolean;
  hasError: boolean;
}

export interface SearchPaletteProps {
  onClose: () => void;
  /** The results page's query, so refining starts from it. */
  initialQuery: string;
}
