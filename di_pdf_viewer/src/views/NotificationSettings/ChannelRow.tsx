import { Switch, Text } from '@vulh/dsys';
import { useId } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { SETTINGS_TYPE_LABEL } from './constants';
import { ChannelRowProps } from './types';

/** One event type with its In app and Email switches. Security is locked on and says why. */
export function ChannelRow({ type, form, locked, onChange }: ChannelRowProps) {
  const { t } = useTranslation();
  const labelId = useId();
  const hintId = useId();
  const channel = form.channels[type];
  const label = t(SETTINGS_TYPE_LABEL[type]);

  return (
    <div className="grid grid-cols-[1fr_4.5rem_4.5rem] items-center gap-x-2 py-2.5">
      <div className="min-w-0">
        <Text id={labelId} size="sm" weight="medium">
          {label}
        </Text>
        {locked && (
          <Text id={hintId} size="xs" variant="muted">
            {t('notificationSettings.locked')}
          </Text>
        )}
      </div>
      <div className="flex justify-end">
        <Switch
          checked={locked || channel.inApp}
          disabled={locked}
          aria-label={t('notificationSettings.inAppFor', { type: label })}
          aria-describedby={locked ? hintId : undefined}
          onCheckedChange={(value) => onChange(type, 'inApp', value)}
        />
      </div>
      <div className="flex justify-end">
        <Switch
          checked={locked || channel.email}
          disabled={locked}
          aria-label={t('notificationSettings.emailFor', { type: label })}
          aria-describedby={locked ? hintId : undefined}
          onCheckedChange={(value) => onChange(type, 'email', value)}
        />
      </div>
    </div>
  );
}
