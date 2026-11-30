import { faArrowUpFromBracket, faCloud, faFolder } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import imgEmpty from '~/assets/svg/img_empty_in_progress_pic.svg';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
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
      <img src={imgEmpty} alt="No Document" />
      <span className="text-[1.8rem] text-muted-foreground">{t('dashboard.noDocsFound')}</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="brand" className="gap-2">
            <FontAwesomeIcon icon={faArrowUpFromBracket} />
            {t('dashboard.uploadDocument')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={handleLocalClick}>
            <FontAwesomeIcon icon={faFolder} />
            {t('dashboard.fromLocalFile')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void handleDriveClick()}>
            <FontAwesomeIcon icon={faCloud} />
            {t('dashboard.fromGoogleDrive')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
