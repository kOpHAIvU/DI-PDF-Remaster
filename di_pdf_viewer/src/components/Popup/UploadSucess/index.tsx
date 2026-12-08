import { Alert, AlertTitle } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function UploadSucess() {
  const { t } = useTranslation();
  return (
    <StatusToast>
      <Alert variant="success" role="status">
        <AlertTitle>{t('popup.uploaded')}</AlertTitle>
      </Alert>
    </StatusToast>
  );
}
