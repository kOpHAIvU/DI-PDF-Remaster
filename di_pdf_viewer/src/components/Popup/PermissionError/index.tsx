import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function PermissionError({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return <StatusToast variant="error" title={t('popup.permissionUpdateFailed')} onClose={onClose} />;
}
