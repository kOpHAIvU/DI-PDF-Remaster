import type { LibraryItem } from '~/services/types';

/** One row of the Merge dialog: a stored file or one from the computer. */
export interface MergeItem {
  key: string;
  name: string;
  /** Bytes. */
  size: number;
  source: 'file' | 'upload';
  fileId?: string;
  file?: File;
  /** Stored preview, or an object URL rendered from the local file. */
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
  /** Files the dialog starts with (the dashboard selection), in list order. */
  initialFiles: LibraryItem[];
  /** Free storage in bytes, or null while unknown. */
  storageLeft: number | null;
  onClose: () => void;
  /** After a merge: the new file. */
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
  /** How many more can be added. */
  room: number;
  onOpenChange: (open: boolean) => void;
  onAdd: (rows: LibraryItem[]) => void;
}
