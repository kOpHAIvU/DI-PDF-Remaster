import { deletePDF } from '~/utils/indexedDB';

import { apiRequest } from './apiClient';
import { libraryService } from './libraryService';
import { RestoredItem, TrashItem, TrashSelection } from './types';

/** The caller's Trash. `DELETE /pdf-files/:id` moves a file here; deleting forever happens only from Trash. */
export const trashService = {
  list: async () => (await apiRequest<TrashItem[]>('/trash')).data,

  /** Moves one of your files to Trash (it can be restored for 30 days). */
  trashFile: async (fileId: string) => {
    await apiRequest<unknown>(`/pdf-files/${fileId}`, { method: 'DELETE' });
    libraryService.invalidateLists();
  },

  restore: async (selection: TrashSelection) => {
    const { data } = await apiRequest<{ restored: RestoredItem[] }>('/trash/restore', {
      method: 'POST',
      body: selection,
    });
    libraryService.invalidateLists();
    return data.restored;
  },

  deleteForever: async (selection: TrashSelection) => {
    await apiRequest<unknown>('/trash/items', { method: 'DELETE', body: selection });
    // The PDF bytes cached for offline opening go too.
    await Promise.all(selection.fileIds.map((id) => deletePDF(id).catch(() => undefined)));
  },

  empty: async () => {
    await apiRequest<unknown>('/trash', { method: 'DELETE' });
  },
};
