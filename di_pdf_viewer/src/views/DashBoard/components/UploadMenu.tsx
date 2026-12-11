import { faArrowUpFromBracket, faCloud, faFolder, faObjectGroup } from '@fortawesome/free-solid-svg-icons';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Icon } from '@vulh/dsys';

import { useLibrary } from '~/contexts/LibraryContext';
import { useTranslation } from '~/hooks/useTranslation';

/** Empty states' Upload (`outline`: the header's New is the primary): this computer or Google Drive, into the folder shown. */
export function UploadMenu() {
  const { t } = useTranslation();
  const { openFilePicker, openDrivePicker, openMerge } = useLibrary();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Icon icon={faArrowUpFromBracket} />
          {t('files.upload')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[200px]">
        <DropdownMenuItem onSelect={openFilePicker}>
          <Icon icon={faFolder} />
          {t('dashboard.fromLocalFile')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={openDrivePicker}>
          <Icon icon={faCloud} />
          {t('dashboard.fromGoogleDrive')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openMerge()}>
          <Icon icon={faObjectGroup} />
          {t('merge.uploadMenu.merge')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
