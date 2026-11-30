import { cachedRequest, invalidateCache, TTL } from '~/utils/requestCache';

import { apiRequest } from './apiClient';
import { RECENT_DOCUMENTS_CACHE_KEY } from './constants';
import { RecentDocumentPage, RecentDocumentQuery, RecentDocumentResponse } from './types';

const toPage = ({ totalRecords, totalPages, returnData }: RecentDocumentResponse): RecentDocumentPage => ({
  totalRecords,
  totalPages,
  rows: returnData.map(({ recent, pdf, user }) => {
    const [time, date] = recent.date.split(' ');
    return {
      fileId: pdf._id,
      filename: pdf.fileName,
      ownerId: user._id,
      ownerName: user.fullName,
      avatar: user.avatar,
      date,
      time,
    };
  }),
});

export const documentService = {
  /** Cached briefly: going Dashboard → Viewer → back re-uses the list instead of refetching. */
  getRecentDocuments: ({ page, limit, isDesc }: RecentDocumentQuery) =>
    cachedRequest(
      `${RECENT_DOCUMENTS_CACHE_KEY}${page}:${limit}:${isDesc}`,
      async () =>
        toPage((await apiRequest<RecentDocumentResponse>('/recent-document', { query: { page, limit, isDesc } })).data),
      TTL.SHORT,
    ),

  invalidateRecentDocuments: () => invalidateCache(RECENT_DOCUMENTS_CACHE_KEY),

  /** Removes the file from the caller's own Recent list; the file itself stays. */
  removeFromRecent: async (fileId: string) => {
    await apiRequest<unknown>(`/recent-document/${fileId}`, { method: 'DELETE' });
    invalidateCache(RECENT_DOCUMENTS_CACHE_KEY);
  },
};
