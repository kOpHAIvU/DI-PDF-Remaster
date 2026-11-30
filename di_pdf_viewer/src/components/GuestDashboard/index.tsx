import { faUser } from '@fortawesome/free-solid-svg-icons';
import { Button, Heading, Icon } from '@vulh/dsys';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

export function GuestDashboard() {
  const { t } = useTranslation();
  const { goSignIn } = useAppNavigate();

  return (
    <div className="flex h-[calc(100vh-60px)] flex-col items-center justify-center gap-4 px-4 text-center">
      <Icon icon={faUser} className="size-10 text-muted-foreground" />
      <Heading level={1} size="md" className="flex flex-wrap items-center justify-center gap-1 font-normal">
        {t('guestDashboard.please')}
        <Button variant="link" className="h-auto px-0 text-lg font-semibold" onClick={() => goSignIn()}>
          {t('common.signIn')}
        </Button>
        {t('guestDashboard.experienceMore')}
      </Heading>
    </div>
  );
}
