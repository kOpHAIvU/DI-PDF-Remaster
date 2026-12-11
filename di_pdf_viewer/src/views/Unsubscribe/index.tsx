'use client';

import { faBellSlash, faCircleCheck, faLinkSlash } from '@fortawesome/free-solid-svg-icons';
import { Button } from '@vulh/dsys';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { AuthMessage } from '~/components/AuthMessage';
import { ROUTES } from '~/constants/routes';
import { useTranslation } from '~/hooks/useTranslation';
import { notificationService } from '~/services/notificationService';

import { UNSUBSCRIBED_DEFAULT_KEY, UNSUBSCRIBED_KEY } from './constants';

/**
 * Unsubscribe link of an email (`/unsubscribe?token=…`), signed out or in. Nothing changes until the button is
 * pressed: mail scanners open links, and must not unsubscribe anyone.
 */
export function UnsubscribeView() {
  const { t } = useTranslation();
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'error'>(token ? 'idle' : 'error');
  const [type, setType] = useState<string | null>(null);

  const confirm = async () => {
    if (!token) return;
    setState('working');
    try {
      const result = await notificationService.unsubscribe(token);
      setType(result.type);
      setState('done');
    } catch {
      setState('error');
    }
  };

  const settingsLink = (
    <Button variant="link" size="sm" asChild>
      <Link href={ROUTES.NOTIFICATION_SETTINGS}>{t('unsubscribe.settings')}</Link>
    </Button>
  );

  if (state === 'error') {
    return (
      <AuthMessage icon={faLinkSlash} title={t('unsubscribe.invalidTitle')} description={t('unsubscribe.invalid')}>
        {settingsLink}
      </AuthMessage>
    );
  }

  if (state === 'done') {
    return (
      <AuthMessage
        icon={faCircleCheck}
        title={t('unsubscribe.doneTitle')}
        description={t((type && UNSUBSCRIBED_KEY[type]) || UNSUBSCRIBED_DEFAULT_KEY)}
      >
        {settingsLink}
      </AuthMessage>
    );
  }

  return (
    <AuthMessage icon={faBellSlash} title={t('unsubscribe.title')} description={t('unsubscribe.description')}>
      <Button disabled={state === 'working'} onClick={() => void confirm()}>
        {t('unsubscribe.confirm')}
      </Button>
      {settingsLink}
    </AuthMessage>
  );
}
