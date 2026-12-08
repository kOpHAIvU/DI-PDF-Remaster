import { Alert, AlertTitle } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function PermissionSuccess() {
  const { t } = useTranslation();
  return (
    <StatusToast>
      <Alert variant="success" role="status">
        <AlertTitle>{t('popup.permissionUpdated')}</AlertTitle>
      </Alert>
    </StatusToast>
  );
}
