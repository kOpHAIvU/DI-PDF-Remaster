import { faLock } from '@fortawesome/free-solid-svg-icons';
import { Alert, AlertDescription } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

export function RequireHigherPermission() {
  const { t } = useTranslation();

  return (
    <Alert icon={faLock} className="w-max max-w-xs shadow-md">
      <AlertDescription>{t('annotation.noPermission')}</AlertDescription>
    </Alert>
  );
}
