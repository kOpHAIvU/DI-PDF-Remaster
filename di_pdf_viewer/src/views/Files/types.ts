import { FolderContents } from '~/services/types';

export interface FilesViewProps {
  /** `null`: the top of My documents. */
  folderId: string | null;
}

export type FolderMeta = Pick<FolderContents, 'folder' | 'breadcrumbs' | 'folders'>;
