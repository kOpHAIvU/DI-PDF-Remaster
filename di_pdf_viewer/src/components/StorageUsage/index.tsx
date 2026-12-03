import { cn, Progress, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { formatBytes } from '~/utils/file';

import { STORAGE_WARNING_RATIO } from './constants';
import { StorageUsageProps } from './types';

/** "1.2 MB of 5 MB used" with a bar; turns to the destructive colour near the quota. */
export function StorageUsage({ usage, className }: StorageUsageProps) {
  const { t, i18n } = useTranslation();
  const ratio = usage.limit > 0 ? Math.min(1, usage.used / usage.limit) : 0;
  const isNearLimit = ratio >= STORAGE_WARNING_RATIO;
  const label = t('dashboard.storageUsed', {
    used: formatBytes(usage.used, i18n.language),
    limit: formatBytes(usage.limit, i18n.language),
  });

  return (
    <div className={cn('flex min-w-40 flex-col gap-1', className)}>
      <Text size="sm" variant={isNearLimit ? 'destructive' : 'muted'}>
        {label}
      </Text>
      <Progress
        value={Math.round(ratio * 100)}
        aria-label={t('dashboard.storage')}
        aria-valuetext={label}
        className={cn('h-1.5', isNearLimit && '[&>[data-slot=progress-indicator]]:bg-destructive')}
      />
    </div>
  );
}
