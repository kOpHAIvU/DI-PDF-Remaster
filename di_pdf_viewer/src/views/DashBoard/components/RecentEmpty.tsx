import { faArrowUpFromBracket, faCloud, faUpload } from '@fortawesome/free-solid-svg-icons';
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Icon } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { RecentEmptyProps } from './types';

/**
 * Recent with no files (first-visit design spec 5): a drop zone that says where uploads go, with the same two sources
 * as New. The whole page stays the drop target (`useFileDrop`); this box only shows where to drop.
 */
export function RecentEmpty({ onUpload, onImport }: RecentEmptyProps) {
  const { t } = useTranslation();

  return (
    <Empty className="rounded-xl border-2 border-dashed py-10 md:py-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={faArrowUpFromBracket} />
        </EmptyMedia>
        <EmptyTitle>{t('onboarding.drop.title')}</EmptyTitle>
        <EmptyDescription>{t('onboarding.drop.description')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center">
        <Button variant="outline" onClick={onUpload}>
          <Icon icon={faUpload} />
          {t('nav.uploadFile')}
        </Button>
        <Button variant="outline" onClick={onImport}>
          <Icon icon={faCloud} />
          {t('nav.importFromDrive')}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
