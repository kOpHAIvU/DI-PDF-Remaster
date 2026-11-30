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
      className="mb-2.5"
      trailing={
        <select
          value={sharedUser.access || ACCESS.VIEW}
          onChange={(e) => onAccessChange(sharedUser.userId, e.target.value)}
          className="ml-auto h-9 cursor-pointer rounded-md border border-input bg-background px-2.5 py-1 text-[1.2rem] shadow-sm transition-colors hover:bg-accent focus:outline-none focus:ring-1 focus:ring-ring"
        >
          {ACCESS_OPTIONS.map(({ value, labelKey }) => (
            <option key={value} value={value}>
              {t(labelKey)}
            </option>
          ))}
        </select>
      }
    />
  );
}
