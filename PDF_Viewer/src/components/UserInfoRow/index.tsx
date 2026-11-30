import { ReactNode } from 'react';

import { useAuth } from '~/contexts/AuthContext';
import { useTranslation } from '~/hooks/useTranslation';
import { cn } from '~/lib/utils';
import { UserSummary } from '~/services/types';
import { getAvatarUrl, orFallback } from '~/utils/user';

interface UserInfoRowProps {
  user: UserSummary | null;
  /** Right-aligned content: owner badge, access select, … */
  trailing?: ReactNode;
  className?: string;
}

/** Avatar + name (+ "(You)") + email row shared by the owner and shared-user lists. */
export function UserInfoRow({ user, trailing, className }: UserInfoRowProps) {
  const { t } = useTranslation();
  const { profile } = useAuth();

  return (
    <div className={cn('flex h-[45px] items-center gap-2', className)}>
      <img src={getAvatarUrl(user?.avatar)} className="h-10 w-10 shrink-0 rounded-full object-cover" alt="avatar" />
      <div className="flex flex-col">
        <strong className="text-[1.4rem] font-semibold text-foreground">
          {orFallback(user?.fullName, t('common.noName'))} {user && user._id === profile?._id && t('common.you')}
        </strong>
        <span className="text-[1.2rem] text-muted-foreground">{orFallback(user?.gmail, t('common.notAvailable'))}</span>
      </div>
      {trailing}
    </div>
  );
}
