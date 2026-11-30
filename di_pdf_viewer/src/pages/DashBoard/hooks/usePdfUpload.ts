import { useCallback, useState } from 'react';

import { useTimedFlag } from '~/hooks/useTimedFlag';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { PDF_ERROR } from '~/services/constants';
import { pdfService } from '~/services/pdfService';
import { isPasswordProtectedPdf, isValidUploadFile } from '~/utils/file';

const WARNING_MS = 2000;
const SUCCESS_MS = 1000;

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
    async (file: File) => {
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
        await pdfService.upload(file);
        showSuccessToast(onUploaded);
      } catch (error) {
        console.error('Upload failed:', error);
        if (error instanceof ApiError && error.message === PDF_ERROR.OUT_OF_MEMORY) {
          showWarning('dashboard.errors.outOfStorage');
        }
      } finally {
        setIsUploading(false);
      }
    },
    [onUploaded, showWarning, showSuccessToast],
  );

  return { upload, showWarning, isUploading, warning, warningText, success };
}
