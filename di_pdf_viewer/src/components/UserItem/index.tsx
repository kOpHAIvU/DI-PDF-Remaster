import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@vulh/dsys';

import { UserInfoRow } from '~/components/UserInfoRow';
import { useTranslation } from '~/hooks/useTranslation';
import { useUserInfo } from '~/hooks/useUserInfo';
import { ACCESS, SharedUser } from '~/services/types';

const ACCESS_OPTIONS = [
  { value: ACCESS.EDIT, labelKey: 'sharing.access.edit' },
  { value: ACCESS.VIEW, labelKey: 'sharing.access.view' },
  { value: ACCESS.REMOVE, labelKey: 'sharing.access.remove' },
] as const;

interface UserItemProps {
  sharedUser: SharedUser;
  onAccessChange: (userId: string, access: string) => void;
}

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
