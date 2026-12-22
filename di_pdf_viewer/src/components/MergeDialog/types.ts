import type { LibraryItem } from '~/services/types';

export interface MergeItem {
  key: string;
  name: string;
  /** Bytes. */
  size: number;
  source: 'file' | 'upload';
  fileId?: string;
  file?: File;
  thumbnailUrl: string | null;
  /** Known for files from the computer, and for stored ones once the server reported it. */
  pageCount: number | null;
  rangeMode: 'all' | 'custom';
  range: string;
  /** i18n text under the row, from the range check or the server. */
  error: string | null;
}

export interface MergeDialogProps {
  open: boolean;
  initialFiles: LibraryItem[];
  /** Free storage in bytes, or null while unknown. */
  storageLeft: number | null;
  onClose: () => void;
  onMerged: (file: { _id: string; fileName: string }, count: number) => void;
}

export interface MergeRowProps {
  item: MergeItem;
  position: number;
  total: number;
  locked: boolean;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  onRangeModeChange: (mode: MergeItem['rangeMode']) => void;
  onRangeChange: (range: string) => void;
  onRangeBlur: () => void;
}

export interface DocumentPickerProps {
  open: boolean;
  /** Files already in the merge: shown checked and disabled. */
  excludeIds: ReadonlySet<string>;
  room: number;
  onOpenChange: (open: boolean) => void;
  onAdd: (rows: LibraryItem[]) => void;
}
