import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function UploadWarning({ onClose, text }: { onClose: () => void; text: string }) {
  const { t } = useTranslation();
  return <StatusToast variant="error" title={t('popup.cannotUpload')} description={text} onClose={onClose} />;
}
