import { faArrowUpFromBracket, faCloud, faFolder } from '@fortawesome/free-solid-svg-icons';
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
import Image from 'next/image';

import imgEmpty from '~/assets/svg/img_empty_in_progress_pic.svg';
import { useTranslation } from '~/hooks/useTranslation';

import { DocsEmptyProps } from './types';

export function DocsEmpty({ handleLocalClick, handleDriveClick }: DocsEmptyProps) {
  const { t } = useTranslation();

  return (
    <Empty className="py-16 md:py-16">
      <EmptyHeader className="max-w-sm">
        <EmptyMedia>
          <Image className="w-full max-w-xs sm:max-w-sm" src={imgEmpty} alt="" priority />
        </EmptyMedia>
        <EmptyTitle className="font-normal text-muted-foreground">{t('dashboard.noDocsFound')}</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>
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
