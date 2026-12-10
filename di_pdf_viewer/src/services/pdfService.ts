import { ENV } from '~/config/env';
import { getToken } from '~/utils/authToken';
import { invalidateCache } from '~/utils/requestCache';
import { thumbnailFileName } from '~/utils/thumbnail';

import { ApiError, apiRequest } from './apiClient';
import { LIBRARY_CACHE_KEY, MERGE_FILES_FIELD, MERGE_PLAN_FIELD, THUMBNAIL_FIELD, UPLOAD_TYPE } from './constants';
import { documentService } from './documentService';
import { ACCESS, MergePlan, MergeResult, PdfData, PdfDetail, SharedLink, PdfResponse, SharingResponse } from './types';

export const pdfService = {
  getPdf: async (pdfId: string, shared?: string | null): Promise<PdfDetail> => {
    const { data } = await apiRequest<PdfResponse>(`/pdf-files/${pdfId}`, { query: { shared } });
    return {
      annotations: data.annotations ?? [],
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
        hasThumbnail: !!data.file.thumbnailPath,
      },
    };
  },

  /**
   * Owner only. The share dialog's data without opening the file: no "Last opened" bump, no download URL.
   * The fields the dialog doesn't use are left empty.
   */
  getSharing: async (fileId: string): Promise<PdfData> => {
    const { data } = await apiRequest<SharingResponse>(`/pdf-files/${fileId}/sharing`);
    return {
      _id: data._id,
      fileName: data.fileName,
      ownerId: data.ownerId,
      isPublic: data.isPublic,
      sharedWith: data.sharedWith ?? [],
      sharedLink: data.sharedLink ?? [],
      access: ACCESS.OWNER,
      url: '',
      updatedAt: '',
      hasThumbnail: false,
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

  /** Owner only. */
  renameFile: async (fileId: string, fileName: string) => {
    await apiRequest<unknown>(`/pdf-files/${fileId}`, { method: 'PATCH', body: { fileName } });
    documentService.invalidateRecentDocuments();
  },

  /** Owner only. Deletes the file for everyone, and drops it from this browser's PDF cache. */

  /** `keepalive` lets the save finish after the tab closes (`pagehide`). */
  /**
   * Combines 2–10 PDFs into a new private file (docs/design/merge-pdf-spec.md): files you can open by id, files from
   * the computer by their index in `uploads`. Resolves with the new file; rejects with ApiError (its body may name the
   * failing `part`).
   */
  merge: async (plan: MergePlan, uploads: File[], signal?: AbortSignal) => {
    const body = new FormData();
    body.append(MERGE_PLAN_FIELD, JSON.stringify(plan));
    uploads.forEach((file) => body.append(MERGE_FILES_FIELD, file, file.name));
    const { data } = await apiRequest<MergeResult>('/pdf-files/merge', { method: 'POST', body, signal });
    documentService.invalidateRecentDocuments();
    invalidateCache(LIBRARY_CACHE_KEY);
    return data.newPdfFile;
  },

  /** Owner or Edit. Sends the first-page preview of a file that has none; the server keeps an existing one. */
  uploadThumbnail: async (fileId: string, thumbnail: Blob) => {
    const body = new FormData();
    body.append(THUMBNAIL_FIELD, thumbnail, thumbnailFileName(thumbnail));
    await apiRequest<unknown>(`/pdf-files/${fileId}/thumbnail`, { method: 'PUT', body });
    documentService.invalidateRecentDocuments();
  },

  /**
   * XHR instead of fetch so upload progress can be reported. Resolves on 2xx, rejects with ApiError.
   * `thumbnail` is the optional first-page preview; the server ignores it if it isn't valid.
   */
  /** `folderId`: upload into one of your folders (the "My documents" root when omitted). */
  upload: (file: File, thumbnail?: Blob | null, onProgress?: (percent: number) => void, folderId?: string | null) =>
    new Promise<void>((resolve, reject) => {
      const body = new FormData();
      body.append('file', file);
      body.append('fileName', file.name);
      body.append('type', UPLOAD_TYPE);
      if (folderId) body.append('folderId', folderId);
      if (thumbnail) body.append(THUMBNAIL_FIELD, thumbnail, thumbnailFileName(thumbnail));

      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) onProgress?.((event.loaded / event.total) * 100);
      });
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          documentService.invalidateRecentDocuments();
          invalidateCache(LIBRARY_CACHE_KEY);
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
