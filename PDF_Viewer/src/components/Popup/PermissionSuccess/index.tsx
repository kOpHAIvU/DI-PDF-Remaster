import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function PermissionSuccess({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return <StatusToast variant="success" title={t('popup.permissionUpdated')} onClose={onClose} />;
}
