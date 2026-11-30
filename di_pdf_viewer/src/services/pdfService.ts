import { ENV } from '~/config/env';
import { getToken } from '~/utils/authToken';

import { ApiError, apiRequest } from './apiClient';
import { documentService } from './documentService';
import { PdfDetail, SharedLink } from './types';

export const UPLOAD_TYPE = 'Default';

interface PdfResponse {
  url: string;
  access: string;
  annotation: { xfdf: string };
  file: {
    _id: string;
    ownerId: string;
    fileName: string;
    sharedLink: SharedLink[];
    sharedWith: { userId: string; access: string }[];
    isPublic: boolean;
    updatedAt: string;
  };
}

export const pdfService = {
  getPdf: async (pdfId: string, shared?: string | null): Promise<PdfDetail> => {
    const { data } = await apiRequest<PdfResponse>(`/pdf-files/${pdfId}`, { query: { shared } });
    return {
      xfdf: data.annotation?.xfdf ?? '',
      pdf: {
        _id: data.file._id,
        url: data.url,
        ownerId: data.file.ownerId,
        access: data.access,
        fileName: data.file.fileName,
        sharedLink: data.file.sharedLink,
        sharedWith: data.file.sharedWith,
        isPublic: data.file.isPublic,
        updatedAt: data.file.updatedAt,
      },
    };
  },

  setPublic: async (fileId: string, isPublic: boolean) =>
    (
      await apiRequest<{ sharedLink: SharedLink[] }>('/pdf-files/public', {
        method: 'PATCH',
        body: { fileId, isPublic },
      })
    ).data,

  addUserPermission: (fileId: string, userId: string, access: string) =>
    apiRequest<unknown>('/pdf-files/add-user-permission', { method: 'POST', body: { fileId, userId, access } }),

  saveAnnotations: (pdfId: string, xfdf: string) =>
    apiRequest<unknown>('/annotations', { method: 'POST', body: { pdfId, xfdf } }),

  /** XHR instead of fetch so upload progress can be reported. Resolves on 2xx, rejects with ApiError. */
  upload: (file: File, onProgress?: (percent: number) => void) =>
    new Promise<void>((resolve, reject) => {
      const body = new FormData();
      body.append('file', file);
      body.append('fileName', file.name);
      body.append('fileSize', file.size.toString());
      body.append('type', UPLOAD_TYPE);

      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) onProgress?.((event.loaded / event.total) * 100);
      });
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          documentService.invalidateRecentDocuments();
          resolve();
          return;
        }
        let message = xhr.statusText;
        try {
          message = (JSON.parse(xhr.responseText) as { message?: string }).message ?? message;
        } catch {
          // non-JSON error body: keep statusText
        }
        reject(new ApiError(message, xhr.status, xhr.responseText));
      };
      xhr.onerror = () => reject(new ApiError('Network error', 0));

      xhr.open('POST', `${ENV.BE_URI}/pdf-files/upload`);
      xhr.setRequestHeader('Authorization', `Bearer ${getToken() ?? ''}`);
      xhr.send(body);
    }),
};

export const PDF_ERROR = {
  NOT_FOUND: 'File id not found',
  OUT_OF_MEMORY: 'Out of memory!',
} as const;
