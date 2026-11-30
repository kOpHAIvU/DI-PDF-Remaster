import { Avatar, AvatarFallback, AvatarImage, cn, Text } from '@vulh/dsys';

import { useAuth } from '~/contexts/AuthContext';
import { useTranslation } from '~/hooks/useTranslation';
import { getAvatarUrl, orFallback } from '~/utils/user';

import { UserInfoRowProps } from './types';

/** Avatar + name (+ "(You)") + email row shared by the owner and shared-user lists. */
export function UserInfoRow({ user, trailing, className }: UserInfoRowProps) {
  const { t } = useTranslation();
  const { profile } = useAuth();

  return (
    <div className={cn('flex min-h-12 items-center gap-3', className)}>
      <Avatar className="size-8">
        <AvatarImage src={getAvatarUrl(user?.avatar)} alt="" />
        <AvatarFallback />
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <Text weight="semibold" className="truncate">
          {orFallback(user?.fullName, t('common.noName'))} {user && user._id === profile?._id && t('common.you')}
        </Text>
        <Text variant="muted" size="xs" className="truncate">
          {orFallback(user?.gmail, t('common.notAvailable'))}
        </Text>
      </div>
      {trailing}
    </div>
  );
}
