import { faLink, faLock } from '@fortawesome/free-solid-svg-icons';
import { cn, Icon, Text } from '@vulh/dsys';

import { UserAvatar } from '~/components/UserAvatar';
import { useTranslation } from '~/hooks/useTranslation';

import { SHARING_AVATARS } from './constants';
import { SharingSummaryProps } from './types';

/** Private, "Anyone with the link", or up to 3 avatars and "N people". */
export function SharingSummary({ sharing, className }: SharingSummaryProps) {
  const { t } = useTranslation();
  const classes = cn('flex min-w-0 items-center gap-1.5', className);

  if (sharing.kind === 'link') {
    return (
      <Text variant="muted" size="xs" className={classes}>
        <Icon icon={faLink} size="xs" />
        <span className="truncate">{t('dashboard.share.link')}</span>
      </Text>
    );
  }

  if (sharing.kind === 'people') {
    return (
      <Text variant="muted" size="xs" asChild>
        <div className={classes}>
          <span className="flex shrink-0 -space-x-1.5" aria-hidden="true">
            {sharing.people.slice(0, SHARING_AVATARS).map((person, index) => (
              <UserAvatar
                key={`${person.fullName}-${index}`}
                name={person.fullName}
                avatar={person.avatar}
                className="size-5 border-2 border-card"
                fallbackClassName="text-[0.5rem]"
              />
            ))}
          </span>
          <span className="truncate">{t('dashboard.share.people', { count: sharing.peopleCount })}</span>
        </div>
      </Text>
    );
  }

  return (
    <Text variant="muted" size="xs" className={classes}>
      <Icon icon={faLock} size="xs" />
      <span className="truncate">{t('dashboard.share.private')}</span>
    </Text>
  );
}
