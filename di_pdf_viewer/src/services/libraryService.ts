import { invalidateCache } from '~/utils/requestCache';

import { apiRequest } from './apiClient';
import { LIBRARY_CACHE_KEY, RECENT_DOCUMENTS_CACHE_KEY, ROOT_FOLDER_ID } from './constants';
import {
  FolderColor,
  FolderContents,
  FolderNode,
  LibraryCounts,
  LibraryPage,
  LibraryResponse,
  ListQuery,
  MoveItemsPayload,
  MoveResult,
} from './types';

const toPage = ({ totalRecords, totalPages, items }: LibraryResponse): LibraryPage => ({
  totalRecords,
  totalPages,
  rows: items ?? [],
});

const toQuery = (query: ListQuery) => ({ ...query });

/** Lists change after any move, star or Trash action: drop every cached list page. */
const invalidateLists = () => {
  invalidateCache(RECENT_DOCUMENTS_CACHE_KEY);
  invalidateCache(LIBRARY_CACHE_KEY);
};

/** Folders, the My documents / Shared with me / Starred lists, stars and moves. */
export const libraryService = {
  invalidateLists,

  getFolderTree: async () => (await apiRequest<FolderNode[]>('/folders/tree')).data,

  /** The sidebar badges; not cached, so they follow every change. */
  getCounts: async () => (await apiRequest<LibraryCounts>('/library/counts')).data,

  getFolderContents: async (folderId: string | null, query: ListQuery) => {
    const { data } = await apiRequest<FolderContents>(`/folders/${folderId ?? ROOT_FOLDER_ID}/contents`, {
      query: toQuery(query),
    });
    return { ...data, page: toPage(data) };
  },

  getShared: async (query: ListQuery) =>
    toPage((await apiRequest<LibraryResponse>('/pdf-files/shared', { query: toQuery(query) })).data),

  getStarred: async (query: ListQuery) =>
    toPage((await apiRequest<LibraryResponse>('/pdf-files/starred', { query: toQuery(query) })).data),

  createFolder: async (name: string, parentId: string | null) => {
    const { data } = await apiRequest<FolderNode>('/folders', { method: 'POST', body: { name, parentId } });
    return data;
  },

  updateFolder: async (folderId: string, body: { name?: string; parentId?: string | null; color?: FolderColor }) => {
    const { data } = await apiRequest<FolderNode>(`/folders/${folderId}`, { method: 'PATCH', body });
    invalidateLists();
    return data;
  },

  trashFolder: async (folderId: string) => {
    const { data } = await apiRequest<{ _id: string; name: string; fileCount: number }>(`/folders/${folderId}`, {
      method: 'DELETE',
    });
    invalidateLists();
    return data;
  },

  moveItems: async (body: MoveItemsPayload) => {
    const { data } = await apiRequest<MoveResult>('/pdf-files/move', { method: 'PATCH', body });
    invalidateLists();
    return data;
  },

  setStarred: async (fileId: string, starred: boolean) => {
    await apiRequest<unknown>(`/pdf-files/${fileId}/star`, { method: starred ? 'PUT' : 'DELETE' });
    invalidateLists();
  },
};
