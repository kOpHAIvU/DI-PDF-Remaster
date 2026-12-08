import { faLink, faLock } from '@fortawesome/free-solid-svg-icons';
import { Avatar, AvatarFallback, AvatarImage, cn, Icon, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { getAvatarUrl } from '~/utils/user';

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
              <Avatar key={`${person.fullName}-${index}`} className="size-5 border-2 border-card">
                <AvatarImage src={getAvatarUrl(person.avatar)} alt="" />
                <AvatarFallback className="text-[0.5rem]">{person.fullName.slice(0, 1)}</AvatarFallback>
              </Avatar>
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
