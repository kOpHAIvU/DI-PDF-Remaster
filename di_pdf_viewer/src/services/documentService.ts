import { cachedRequest, invalidateCache, TTL } from '~/utils/requestCache';

import { apiRequest } from './apiClient';
import { RecentDocumentPage } from './types';

const CACHE_KEY = 'documents:recent:';

interface RecentDocumentResponse {
  totalRecords: number;
  totalPages: number;
  returnData: {
    recent: { date: string };
    pdf: { _id: string; fileName: string };
    user: { _id: string; fullName: string; avatar: string };
  }[];
}

interface RecentDocumentQuery {
  page: number;
  limit: number;
  isDesc: boolean;
}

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
      `${CACHE_KEY}${page}:${limit}:${isDesc}`,
      async () =>
        toPage((await apiRequest<RecentDocumentResponse>('/recent-document', { query: { page, limit, isDesc } })).data),
      TTL.SHORT,
    ),

  invalidateRecentDocuments: () => invalidateCache(CACHE_KEY),
};
