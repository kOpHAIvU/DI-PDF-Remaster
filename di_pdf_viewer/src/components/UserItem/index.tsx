import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@vulh/dsys';

import { UserInfoRow } from '~/components/UserInfoRow';
import { useTranslation } from '~/hooks/useTranslation';
import { useUserInfo } from '~/hooks/useUserInfo';
import { ACCESS } from '~/services/types';

import { ACCESS_OPTIONS } from './constants';
import { UserItemProps } from './types';

export function UserItem({ sharedUser, onAccessChange }: UserItemProps) {
  const { t } = useTranslation();
  const user = useUserInfo(sharedUser.userId);

  return (
    <UserInfoRow
      user={user}
      trailing={
        <Select
          value={sharedUser.access || ACCESS.VIEW}
          onValueChange={(value) => onAccessChange(sharedUser.userId, value)}
        >
          <SelectTrigger size="sm" className="ml-auto w-32" aria-label={user?.fullName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACCESS_OPTIONS.map(({ value, labelKey }) => (
              <SelectItem key={value} value={value}>
                {t(labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  );
}
