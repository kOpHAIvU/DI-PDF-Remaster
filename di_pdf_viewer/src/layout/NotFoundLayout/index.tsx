'use client';

import { Button, Heading, Text } from '@vulh/dsys';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

function NotFoundLayout() {
  const { t } = useTranslation();
  const { goHome } = useAppNavigate();

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-2 bg-background p-4 text-center">
      <Text variant="destructive" size="lg" weight="semibold">
        {t('notFound.error')}
      </Text>
      <Heading level={1} className="text-6xl leading-none font-black sm:text-8xl">
        404
      </Heading>
      <Text variant="muted" size="lg" className="mb-4">
        {t('notFound.pageNotFound')}
      </Text>
      <Button onClick={() => goHome()}>{t('common.goToDashboard')}</Button>
    </div>
  );
}

export default NotFoundLayout;
