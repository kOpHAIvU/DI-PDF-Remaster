import type { StoredAnnotation } from '~/lib/pdf-engine/types';

import { apiRequest, apiRequestBytes } from './apiClient';
import { ANNOTATION_RESOURCE_FIELD, SOCKET_ID_HEADER } from './constants';
import { AnnotationOp, AnnotationOpResult, AnnotationRequestOptions, HistoryPage, RestoreTarget } from './types';

/** Per-annotation storage (docs/design/pdf-engine-decision.md, section 4). Rows load with `pdfService.getPdf`. */
export const annotationService = {
  /** Owner or Edit. Saves what changed; each op answers 200 with its new version or 409 with the current row. */
  saveBatch: async (pdfId: string, ops: AnnotationOp[], options: AnnotationRequestOptions = {}) => {
    const { data } = await apiRequest<{ results: AnnotationOpResult[] }>(`/annotations/${pdfId}/batch`, {
      method: 'PUT',
      body: { ops },
      query: { shared: options.shared },
      headers: options.socketId ? { [SOCKET_ID_HEADER]: options.socketId } : undefined,
      keepalive: options.keepalive,
    });
    return data.results;
  },

  /** Owner or Edit. Stores an image (stamp, signature) once and answers its SHA-256. */
  uploadResource: async (pdfId: string, bytes: Uint8Array, type: string, shared?: string | null) => {
    const body = new FormData();
    body.append(ANNOTATION_RESOURCE_FIELD, new Blob([bytes as BlobPart], { type }));
    const { data } = await apiRequest<{ hash: string }>(`/annotations/${pdfId}/resources`, {
      method: 'POST',
      body,
      query: { shared },
    });
    return data.hash;
  },

  /** Owner or Edit. The History timeline, newest first; pass `cursor` for older entries. */
  getHistory: async (pdfId: string, options: { cursor?: string | null; shared?: string | null } = {}) => {
    const { data } = await apiRequest<HistoryPage>(`/annotations/${pdfId}/history`, {
      query: { shared: options.shared, cursor: options.cursor ?? undefined },
    });
    return data;
  },

  /** Owner or Edit. Every annotation as it was right after a history entry, for a read-only preview. */
  getHistoryState: async (pdfId: string, entryId: string, shared?: string | null) => {
    const { data } = await apiRequest<{ rows: StoredAnnotation[] }>(`/annotations/${pdfId}/history/${entryId}/state`, {
      query: { shared },
    });
    return data.rows;
  },

  /** Owner or Edit. Restores a version or one annotation; collaborators and this page get it over the socket. */
  restoreHistory: async (pdfId: string, target: RestoreTarget, shared?: string | null) => {
    const { data } = await apiRequest<{ batchId: string; restored: number }>(`/annotations/${pdfId}/history/restore`, {
      method: 'POST',
      body: target,
      query: { shared },
    });
    return data;
  },

  /** A resource's bytes, by hash. */
  getResource: (pdfId: string, hash: string, shared?: string | null) =>
    apiRequestBytes(`/annotations/${pdfId}/resources/${hash}`, { query: { shared } }),
};
