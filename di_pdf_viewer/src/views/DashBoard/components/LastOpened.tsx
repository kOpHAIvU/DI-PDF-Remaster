import { useTranslation } from '~/hooks/useTranslation';
import { formatDateTime, formatRelative } from '~/utils/date';

import { LastOpenedProps } from './types';

/** "Opened 2 hours ago" (or just "2 hours ago"), with the exact date and time on hover. */
export function LastOpened({ openedAt, withPrefix = false, className }: LastOpenedProps) {
  const { t, i18n } = useTranslation();
  if (!openedAt) return null;

  const time = formatRelative(openedAt, i18n.language);
  // Mid-sentence after "Opened", at the start of a cell otherwise ("Hôm qua" / "yesterday" both read right).
  const label = withPrefix
    ? t('dashboard.openedAt', { time: time.charAt(0).toLocaleLowerCase(i18n.language) + time.slice(1) })
    : time.charAt(0).toLocaleUpperCase(i18n.language) + time.slice(1);
  return (
    <time dateTime={openedAt} title={formatDateTime(openedAt, i18n.language)} className={className}>
      {label}
    </time>
  );
}
