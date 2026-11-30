import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function UploadSucess({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return <StatusToast variant="success" title={t('popup.uploaded')} onClose={onClose} />;
}
