import { useCallback } from 'react';
import useDrivePicker from 'react-google-drive-picker';

import { ENV } from '~/config/env';
import { isPdfMimeType } from '~/utils/file';

interface Options {
  onPicked: (file: File) => void;
  /** Receives an i18n key. */
  onError: (messageKey: string) => void;
}

/** Opens the Google Drive picker and downloads the chosen PDF as a `File`. */
export function useGoogleDrivePicker({ onPicked, onError }: Options) {
  const [openPicker, authResponse] = useDrivePicker();

  return useCallback(() => {
    openPicker({
      clientId: ENV.GOOGLE_CLIENT_ID,
      developerKey: ENV.GOOGLE_API_KEY,
      viewId: 'DOCS',
      showUploadView: true,
      showUploadFolders: true,
      supportDrives: true,
      multiselect: false,
      callbackFunction: async (data) => {
        if (data.action !== 'picked') return;
        const picked = data.docs[0];
        if (!isPdfMimeType(picked.mimeType)) {
          onError('dashboard.errors.invalidFile');
          return;
        }

        const accessToken = authResponse?.access_token;
        if (!accessToken) {
          onError('dashboard.errors.driveTokenMissing');
          return;
        }

        try {
          const response = await fetch(`https://www.googleapis.com/drive/v3/files/${picked.id}?alt=media`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (!response.ok) {
            onError('dashboard.errors.invalidFile');
            return;
          }
          onPicked(new File([await response.blob()], picked.name, { type: picked.mimeType }));
        } catch (error) {
          console.error('Error downloading Google Drive file:', error);
          onError('dashboard.errors.driveLoadFailed');
        }
      },
    });
  }, [openPicker, authResponse, onPicked, onError]);
}
