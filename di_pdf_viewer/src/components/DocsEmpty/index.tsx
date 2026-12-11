import { faArrowUpFromBracket, faCloud, faFileLines, faFolder } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { DocsEmptyProps } from './types';

export function DocsEmpty({ handleLocalClick, handleDriveClick }: DocsEmptyProps) {
  const { t } = useTranslation();

  return (
    <Empty className="py-16 md:py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={faFileLines} />
        </EmptyMedia>
        <EmptyTitle>{t('dashboard.noDocsFound')}</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">
              <Icon icon={faArrowUpFromBracket} />
              {t('dashboard.uploadDocument')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={handleLocalClick}>
              <Icon icon={faFolder} />
              {t('dashboard.fromLocalFile')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleDriveClick()}>
              <Icon icon={faCloud} />
              {t('dashboard.fromGoogleDrive')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </EmptyContent>
    </Empty>
  );
}
