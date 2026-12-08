import {
  faArrowUpRightFromSquare,
  faEllipsisVertical,
  faPen,
  faShareNodes,
  faTrash,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { DocumentActionsMenuProps } from './types';

/**
 * Row menu. Owners can share, rename and delete; people the file is shared with can remove it from their list
 * (an owner's file has no other place to be found, so owners don't get that option).
 */
export function DocumentActionsMenu({
  row,
  isOwner,
  onOpen,
  onShare,
  onRename,
  onDelete,
  onRemoveFromRecent,
  className,
}: DocumentActionsMenuProps) {
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={className}
          aria-label={t('dashboard.actions.menu', { name: row.fileName })}
          // The row or card itself opens the file on click.
          onClick={(event) => event.stopPropagation()}
        >
          <Icon icon={faEllipsisVertical} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        // Solid white surface (the theme's popover colour in dark mode), so the menu never shows the card through.
        // Same width as the Upload menu, with roomier items: the labels are short, so it would otherwise shrink to
        // dsys's 8rem minimum.
        className="min-w-[200px] bg-white text-neutral-950 shadow-lg dark:bg-popover dark:text-popover-foreground [&_[role=menuitem]]:py-2"
        onClick={(event) => event.stopPropagation()}
      >
        <DropdownMenuItem onSelect={() => onOpen(row.fileId)}>
          <Icon icon={faArrowUpRightFromSquare} />
          {t('dashboard.actions.open')}
        </DropdownMenuItem>
        {isOwner ? (
          <>
            <DropdownMenuItem onSelect={() => onShare(row)}>
              <Icon icon={faShareNodes} />
              {t('dashboard.actions.share')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onRename(row)}>
              <Icon icon={faPen} />
              {t('dashboard.actions.rename')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(row)}>
              <Icon icon={faTrash} />
              {t('dashboard.actions.delete')}
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem onSelect={() => onRemoveFromRecent(row)}>
            <Icon icon={faXmark} />
            {t('dashboard.actions.removeFromRecent')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
