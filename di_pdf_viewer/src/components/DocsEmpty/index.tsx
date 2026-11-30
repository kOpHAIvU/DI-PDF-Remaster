import { faArrowUpFromBracket, faCloud, faFolder } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Icon,
  Text,
} from '@vulh/dsys';
import Image from 'next/image';

import imgEmpty from '~/assets/svg/img_empty_in_progress_pic.svg';
import { useTranslation } from '~/hooks/useTranslation';

export function DocsEmpty({
  handleLocalClick,
  handleDriveClick,
}: {
  handleLocalClick: () => void;
  handleDriveClick: () => void | Promise<void>;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16">
      <Image className="w-full max-w-xs sm:max-w-sm" src={imgEmpty} alt="" priority />
      <Text variant="muted" size="lg">
        {t('dashboard.noDocsFound')}
      </Text>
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
    </div>
  );
}
