import { faUser } from '@fortawesome/free-solid-svg-icons';
import { Button, Empty, EmptyHeader, EmptyMedia, EmptyTitle, Icon } from '@vulh/dsys';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

export function GuestDashboard() {
  const { t } = useTranslation();
  const { goSignIn } = useAppNavigate();

  return (
    <Empty className="h-[calc(100vh-60px)] px-4">
      <EmptyHeader className="max-w-xl">
        <EmptyMedia variant="icon" className="size-14 [&_svg:not([class*='size-'])]:size-7">
          <Icon icon={faUser} className="text-muted-foreground" />
        </EmptyMedia>
        <EmptyTitle className="flex flex-wrap items-center justify-center gap-1 text-xl font-normal">
          {t('guestDashboard.please')}
          <Button variant="link" className="h-auto px-0 text-lg font-semibold" onClick={() => goSignIn()}>
            {t('common.signIn')}
          </Button>
          {t('guestDashboard.experienceMore')}
        </EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}
