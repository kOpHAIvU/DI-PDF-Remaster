import { SuggestFile, SuggestFolder } from '~/services/types';

export interface SuggestionsState {
  files: SuggestFile[];
  folders: SuggestFolder[];
  isLoading: boolean;
  hasError: boolean;
}

export interface SearchPaletteProps {
  /** Closes the palette (Esc, a pick, or a search). */
  onClose: () => void;
  /** The results page's query, so refining starts from it. */
  initialQuery: string;
}
