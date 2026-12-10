import { faStar as faStarRegular } from '@fortawesome/free-regular-svg-icons';
import {
  faArrowUpRightFromSquare,
  faEllipsisVertical,
  faFolderTree,
  faPen,
  faShareNodes,
  faStar,
  faTrashCan,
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
 * Row menu. Owners can share, rename, move and move to Trash; everyone can star. On Recent, people the file is shared
 * with can also remove it from their list.
 */
export function DocumentActionsMenu({
  row,
  isOwner,
  onOpen,
  onShare,
  onRename,
  onTrash,
  onMove,
  onRemoveFromRecent,
  onToggleStar,
  isStarred,
  className,
}: DocumentActionsMenuProps) {
  const { t } = useTranslation();
  const starred = isStarred(row);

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
        className="min-w-[200px] bg-white text-neutral-950 shadow-lg dark:bg-popover dark:text-popover-foreground [&_[role=menuitem]]:py-2"
        onClick={(event) => event.stopPropagation()}
      >
        <DropdownMenuItem onSelect={() => onOpen(row.fileId)}>
          <Icon icon={faArrowUpRightFromSquare} />
          {t('dashboard.actions.open')}
        </DropdownMenuItem>
        {isOwner && (
          <>
            <DropdownMenuItem onSelect={() => onShare(row)}>
              <Icon icon={faShareNodes} />
              {t('dashboard.actions.share')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onRename(row)}>
              <Icon icon={faPen} />
              {t('dashboard.actions.rename')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onMove(row)}>
              <Icon icon={faFolderTree} />
              {t('move.action')}
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onSelect={() => onToggleStar(row)}>
          <Icon icon={starred ? faStar : faStarRegular} />
          {t(starred ? 'star.unstar' : 'star.star')}
        </DropdownMenuItem>
        {isOwner ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onTrash(row)}>
              <Icon icon={faTrashCan} />
              {t('trash.moveTo')}
            </DropdownMenuItem>
          </>
        ) : (
          onRemoveFromRecent && (
            <DropdownMenuItem onSelect={() => onRemoveFromRecent(row)}>
              <Icon icon={faXmark} />
              {t('dashboard.actions.removeFromRecent')}
            </DropdownMenuItem>
          )
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
