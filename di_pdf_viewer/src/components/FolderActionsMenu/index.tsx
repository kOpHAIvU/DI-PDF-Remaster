import {
  faArrowUpRightFromSquare,
  faEllipsis,
  faEllipsisVertical,
  faFolderTree,
  faPalette,
  faPen,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Icon,
  SidebarMenuAction,
} from '@vulh/dsys';

import { FolderIcon } from '~/components/FolderIcon';
import { FOLDER_COLORS } from '~/constants/organize';
import { ROUTES } from '~/constants/routes';
import { useLibrary } from '~/contexts/LibraryContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { FolderColor } from '~/services/types';

import { FolderActionsMenuProps } from './types';

/** A folder's ⋮ menu (design spec 5.3): Open, Rename, Move to…, Move to Trash. Used by the card, the list row and the sidebar tree. */
export function FolderActionsMenu({ folder, trigger = 'button', className }: FolderActionsMenuProps) {
  const { t } = useTranslation();
  const { navigate } = useAppNavigate();
  const library = useLibrary();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger === 'sidebar' ? (
          <SidebarMenuAction showOnHover className={className} aria-label={t('folder.menu', { name: folder.name })}>
            <Icon icon={faEllipsis} />
          </SidebarMenuAction>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            className={className}
            aria-label={t('folder.menu', { name: folder.name })}
          >
            <Icon icon={faEllipsisVertical} />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={trigger === 'sidebar' ? 'start' : 'end'}
        side={trigger === 'sidebar' ? 'right' : 'bottom'}
        className="min-w-[200px]"
      >
        <DropdownMenuItem onSelect={() => navigate(ROUTES.FOLDER(folder.id))}>
          <Icon icon={faArrowUpRightFromSquare} />
          {t('dashboard.actions.open')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => library.openRenameFolder(folder)}>
          <Icon icon={faPen} />
          {t('dashboard.actions.rename')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => library.openMove({ files: [], folders: [folder] })}>
          <Icon icon={faFolderTree} />
          {t('move.action')}
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Icon icon={faPalette} />
            {t('folder.color')}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={folder.color}
              onValueChange={(value) => void library.setFolderColor(folder, value as FolderColor)}
            >
              {FOLDER_COLORS.map((color) => (
                <DropdownMenuRadioItem key={color} value={color}>
                  <FolderIcon color={color} />
                  {t(`folder.colors.${color}`)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => void library.trashFolder(folder)}>
          <Icon icon={faTrashCan} />
          {t('trash.moveTo')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
