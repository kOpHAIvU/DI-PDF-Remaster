import { UserInfoRow } from '~/components/UserInfoRow';
import { useTranslation } from '~/hooks/useTranslation';
import { useUserInfo } from '~/hooks/useUserInfo';

export function AdminItem({ ownerId }: { ownerId?: string }) {
  const { t } = useTranslation();
  const owner = useUserInfo(ownerId);

  return (
    <UserInfoRow
      user={owner}
      trailing={
        <span className="ml-auto rounded-md px-2 py-1 text-[1.2rem] font-normal italic text-muted-foreground">
          {t('sharing.owner')}
        </span>
      }
    />
  );
}
