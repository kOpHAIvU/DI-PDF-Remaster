import {
  faArrowUpRightFromSquare,
  faEllipsisVertical,
  faPen,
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
 * Row menu. Owners can rename and delete; people the file is shared with can remove it from their list
 * (an owner's file has no other place to be found, so owners don't get that option).
 */
export function DocumentActionsMenu({
  row,
  isOwner,
  onOpen,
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
      <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuItem onSelect={() => onOpen(row.fileId)}>
          <Icon icon={faArrowUpRightFromSquare} />
          {t('dashboard.actions.open')}
        </DropdownMenuItem>
        {isOwner ? (
          <>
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
