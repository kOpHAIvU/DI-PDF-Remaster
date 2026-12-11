import { faCloud, faFolderPlus, faObjectGroup, faPlus, faUpload } from '@fortawesome/free-solid-svg-icons';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Icon } from '@vulh/dsys';

import { useLibrary } from '~/contexts/LibraryContext';
import { useTranslation } from '~/hooks/useTranslation';

import { NewMenuProps } from './types';

/**
 * My documents' primary action (design spec 5.1): upload a file, import from Google Drive, or make a folder here.
 * The ripple (`animate-cta-ripple`, index.css) pauses on hover, focus and while the menu is open.
 */
export function NewMenu({ folderId, canCreateFolder }: NewMenuProps) {
  const { t } = useTranslation();
  const library = useLibrary();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="lg"
          className="h-10 px-5 text-base motion-safe:animate-cta-ripple motion-safe:hover:animate-none motion-safe:focus-visible:animate-none motion-safe:data-[state=open]:animate-none"
        >
          <Icon icon={faPlus} />
          {t('nav.new')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[220px]">
        <DropdownMenuItem onSelect={library.openFilePicker}>
          <Icon icon={faUpload} />
          {t('nav.uploadFile')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={library.openDrivePicker}>
          <Icon icon={faCloud} />
          {t('nav.importFromDrive')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => library.openMerge()}>
          <Icon icon={faObjectGroup} />
          {t('merge.uploadMenu.merge')}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!canCreateFolder} onSelect={() => library.openNewFolder(folderId)}>
          <Icon icon={faFolderPlus} />
          {t('folder.new')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
