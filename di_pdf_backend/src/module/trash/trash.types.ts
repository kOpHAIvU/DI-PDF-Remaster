import { FolderRef } from '../library/library.types';

export type TrashKind = 'file' | 'folder';

/** One row of the Trash page. */
export interface TrashItem {
  kind: TrashKind;
  id: string;
  name: string;
  /** ISO 8601. */
  trashedAt: string;
  /** When the purge deletes it for good, ISO 8601. */
  purgeAt: string;
  /** Bytes; a folder's is the sum of the files that went with it. */
  size: number;
  /** Folders only: how many files went to Trash with it. */
  fileCount: number;
  /** Where it was: root → folder. Empty for the "My documents" root. */
  location: FolderRef[];
}

export interface RestoredItem {
  kind: TrashKind;
  id: string;
  name: string;
  /** The folder it is back in (`null` for the root). */
  folderId: string | null;
  /** Its folder was gone or in Trash, so it came back to the root. */
  toRoot: boolean;
}
