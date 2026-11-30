import { Spinner, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

/** Full-area loading indicator (dsys Spinner). */
export function Loading() {
  const { t } = useTranslation();

  return (
    <div role="status" className="flex flex-col items-center gap-3">
      <Spinner label="" size="xl" className="text-primary" />
      <Text variant="muted">{t('common.loading')}</Text>
    </div>
  );
}
