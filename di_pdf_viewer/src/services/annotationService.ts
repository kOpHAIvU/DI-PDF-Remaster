import { apiRequest, apiRequestBytes } from './apiClient';
import { ANNOTATION_RESOURCE_FIELD, SOCKET_ID_HEADER } from './constants';
import { AnnotationOp, AnnotationOpResult, AnnotationRequestOptions } from './types';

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

  /** A resource's bytes, by hash. */
  getResource: (pdfId: string, hash: string, shared?: string | null) =>
    apiRequestBytes(`/annotations/${pdfId}/resources/${hash}`, { query: { shared } }),
};
