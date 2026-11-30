import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function PermissionOnProcess({ saveProgress }: { saveProgress: number }) {
  const { t } = useTranslation();
  return <StatusToast variant="progress" title={`${t('popup.uploading')}...`} progress={saveProgress} />;
}
