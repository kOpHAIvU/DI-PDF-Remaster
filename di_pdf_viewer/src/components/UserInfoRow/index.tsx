import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@vulh/dsys';

import { useAuth } from '~/contexts/AuthContext';
import { useTranslation } from '~/hooks/useTranslation';
import { getAvatarUrl, orFallback } from '~/utils/user';

import { UserInfoRowProps } from './types';

/** Avatar + name (+ "(You)") + email row shared by the owner and shared-user lists. */
export function UserInfoRow({ user, trailing, className }: UserInfoRowProps) {
  const { t } = useTranslation();
  const { profile } = useAuth();

  return (
    <Item size="sm" className={className ?? 'min-h-12 flex-nowrap px-0 py-2'}>
      <ItemMedia>
        <Avatar className="size-8">
          <AvatarImage src={getAvatarUrl(user?.avatar)} alt="" />
          <AvatarFallback />
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <ItemTitle className="block w-full truncate font-semibold">
          {orFallback(user?.fullName, t('common.noName'))} {user && user._id === profile?._id && t('common.you')}
        </ItemTitle>
        <ItemDescription className="truncate text-xs">
          {orFallback(user?.gmail, t('common.notAvailable'))}
        </ItemDescription>
      </ItemContent>
      {trailing && <ItemActions>{trailing}</ItemActions>}
    </Item>
  );
}
