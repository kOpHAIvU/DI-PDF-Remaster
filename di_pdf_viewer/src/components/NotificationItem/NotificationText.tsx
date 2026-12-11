import { Trans } from 'react-i18next';

import { NOTIFICATION_ACCESS_KEY, NOTIFICATION_TEXT_KEY } from '~/constants/notifications';
import { useTranslation } from '~/hooks/useTranslation';

import { NotificationPartProps } from './types';

/**
 * "<b>Linh Tran</b> shared <b>Q3 report.pdf</b> with you (can edit)", in the reader's language. Names are escaped
 * before the `<b>` markup is read, so a file called "<b>" stays text.
 */
export function NotificationText({ notification }: NotificationPartProps) {
  const { t, i18n } = useTranslation();
  const { actors, payload, file } = notification;
  const first = actors[0]?.name ?? t('notifications.formerUser');
  const actor =
    actors.length > 1 ? t('notifications.types.andOthers', { actor: first, count: actors.length - 1 }) : first;
  const access = payload.access ? t(NOTIFICATION_ACCESS_KEY[payload.access] ?? payload.access) : '';

  return (
    <Trans
      t={t}
      i18n={i18n}
      i18nKey={NOTIFICATION_TEXT_KEY[notification.type]}
      count={payload.count ?? 1}
      values={{
        actor,
        file: file?.name || payload.fileName || t('notifications.untitledFile'),
        access,
        days: payload.days,
        device: payload.device,
      }}
      components={{ b: <strong className="font-medium text-foreground" /> }}
      tOptions={{ interpolation: { escapeValue: true } }}
      shouldUnescape
    />
  );
}
