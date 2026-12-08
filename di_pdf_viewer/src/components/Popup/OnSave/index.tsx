import { Alert, AlertTitle } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function OnSave() {
  const { t } = useTranslation();
  return (
    <StatusToast>
      <Alert variant="info" role="status">
        <AlertTitle>{t('popup.saving')}…</AlertTitle>
      </Alert>
    </StatusToast>
  );
}
