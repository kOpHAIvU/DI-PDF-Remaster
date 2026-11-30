import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function UploadProcess() {
  const { t } = useTranslation();
  return <StatusToast variant="progress" title={`${t('popup.uploading')}...`} />;
}
