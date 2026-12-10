import { useCallback, useState } from 'react';

import { useTimedFlag } from '~/hooks/useTimedFlag';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { PDF_ERROR } from '~/services/constants';
import { pdfService } from '~/services/pdfService';
import { isPasswordProtectedPdf, isValidUploadFile } from '~/utils/file';
import { renderPdfThumbnail } from '~/utils/thumbnail';

const WARNING_MS = 2000;
const SUCCESS_MS = 1000;

/** Maps an upload failure to the i18n key of the warning to show. */
const uploadErrorKey = (error: unknown) => {
  if (!(error instanceof ApiError)) return 'dashboard.errors.uploadFailed';
  switch (error.message) {
    case PDF_ERROR.OUT_OF_MEMORY:
      return 'dashboard.errors.outOfStorage';
    case PDF_ERROR.ONLY_PDF:
    case PDF_ERROR.FILE_TOO_LARGE:
      return 'dashboard.errors.invalidFile';
    default:
      return 'dashboard.errors.uploadFailed';
  }
};

/**
 * Validates and uploads a PDF, driving the warning / progress / success toasts.
 * `onUploaded` runs after the success toast closes (Dashboard reloads its list there).
 */
export function usePdfUpload(onUploaded: () => void) {
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const [warningText, setWarningText] = useState('');
  const warning = useTimedFlag(WARNING_MS);
  const success = useTimedFlag(SUCCESS_MS);
  const { show: showWarningToast } = warning;
  const { show: showSuccessToast } = success;

  const showWarning = useCallback(
    (key: string) => {
      setWarningText(t(key));
      showWarningToast();
    },
    [t, showWarningToast],
  );

  const upload = useCallback(
    async (file: File, folderId?: string | null) => {
      if (!isValidUploadFile(file)) {
        showWarning('dashboard.errors.invalidFile');
        return;
      }
      if (await isPasswordProtectedPdf(file)) {
        showWarning('dashboard.errors.passwordProtected');
        return;
      }

      setIsUploading(true);
      try {
        // Best effort: without a preview the file still uploads and the Dashboard shows the fallback icon.
        const thumbnail = await renderPdfThumbnail(file);
        await pdfService.upload(file, thumbnail, undefined, folderId);
        showSuccessToast(onUploaded);
      } catch (error) {
        console.error('Upload failed:', error);
        showWarning(uploadErrorKey(error));
      } finally {
        setIsUploading(false);
      }
    },
    [onUploaded, showWarning, showSuccessToast],
  );

  return { upload, showWarning, isUploading, warning, warningText, success };
}
