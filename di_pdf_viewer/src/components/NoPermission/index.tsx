import { Button, Heading, Text } from '@vulh/dsys';
import Image from 'next/image';

import noPermission from '~/assets/images/no-permission.jpg';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

export function NoPermission() {
  const { t } = useTranslation();
  const { goHome } = useAppNavigate();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center md:flex-row md:gap-8 md:text-left">
      <Image className="size-40 object-contain md:size-60" src={noPermission} alt="" />
      <div className="flex flex-col gap-3">
        <Heading level={1}>{t('viewer.noPermissionTitle')}</Heading>
        <Text variant="muted" size="lg">
          {t('viewer.noPermission')}
        </Text>
        <div>
          <Button size="lg" className="mt-3" onClick={() => goHome()}>
            {t('common.goToDashboard')}
          </Button>
        </div>
      </div>
    </div>
  );
}
