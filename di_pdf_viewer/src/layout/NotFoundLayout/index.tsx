'use client';

import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle, Text } from '@vulh/dsys';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

function NotFoundLayout() {
  const { t } = useTranslation();
  const { goHome } = useAppNavigate();

  return (
    <Empty className="h-screen bg-background p-4">
      <EmptyHeader className="gap-2">
        <Text variant="destructive" size="lg" weight="semibold">
          {t('notFound.error')}
        </Text>
        <EmptyTitle className="text-6xl leading-none font-black sm:text-8xl" role="heading" aria-level={1}>
          404
        </EmptyTitle>
        <EmptyDescription className="text-lg">{t('notFound.pageNotFound')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={() => goHome()}>{t('common.goToDashboard')}</Button>
      </EmptyContent>
    </Empty>
  );
}

export default NotFoundLayout;
