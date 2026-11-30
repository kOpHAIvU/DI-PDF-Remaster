import { Badge } from '@vulh/dsys';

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
        <Badge variant="outline" className="ml-auto">
          {t('sharing.owner')}
        </Badge>
      }
    />
  );
}
