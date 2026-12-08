import { Alert, AlertTitle } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function PermissionOnProcess() {
  const { t } = useTranslation();
  return (
    <StatusToast>
      <Alert variant="info" role="status">
        <AlertTitle>{t('popup.uploading')}…</AlertTitle>
      </Alert>
    </StatusToast>
  );
}
