import { Alert, AlertTitle } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function PermissionError() {
  const { t } = useTranslation();
  return (
    <StatusToast>
      <Alert variant="destructive">
        <AlertTitle>{t('popup.permissionUpdateFailed')}</AlertTitle>
      </Alert>
    </StatusToast>
  );
}
