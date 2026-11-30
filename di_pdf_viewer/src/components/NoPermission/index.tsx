import { faLock } from '@fortawesome/free-solid-svg-icons';
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Icon } from '@vulh/dsys';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

export function NoPermission() {
  const { t } = useTranslation();
  const { goHome } = useAppNavigate();

  return (
    <Empty className="h-full gap-6 md:flex-row md:gap-8 md:text-left">
      <EmptyMedia variant="icon" className="mb-0 size-24 rounded-full md:size-32">
        <Icon icon={faLock} className="size-10 text-muted-foreground md:size-14" />
      </EmptyMedia>
      <div className="flex flex-col items-center gap-4 md:items-start">
        <EmptyHeader className="max-w-md md:items-start md:text-left">
          <EmptyTitle className="text-2xl font-bold" role="heading" aria-level={1}>
            {t('viewer.noPermissionTitle')}
          </EmptyTitle>
          <EmptyDescription className="text-base">{t('viewer.noPermission')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="md:items-start">
          <Button size="lg" onClick={() => goHome()}>
            {t('common.goToDashboard')}
          </Button>
        </EmptyContent>
      </div>
    </Empty>
  );
}
