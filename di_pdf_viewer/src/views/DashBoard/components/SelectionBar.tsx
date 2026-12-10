import { faFolderTree, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Button, Icon, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { SelectionBarProps } from './types';

/**
 * Replaces the sort/view toolbar while files are selected. Your own files can be moved or moved to Trash; on Recent,
 * files shared with you can be removed from your list. Each button names how many files it acts on.
 */
export function SelectionBar({
  count,
  ownedCount,
  sharedCount,
  isBusy,
  onMove,
  onTrash,
  onRemoveFromRecent,
  onClear,
}: SelectionBarProps) {
  const { t } = useTranslation();

  return (
    <div
      role="toolbar"
      aria-label={t('dashboard.selection.toolbar')}
      className="mb-3 flex min-h-9 flex-wrap items-center gap-2 rounded-lg border bg-card px-2 py-1 shadow-xs"
    >
      <Button variant="ghost" size="icon-sm" aria-label={t('dashboard.selection.clear')} onClick={onClear}>
        <Icon icon={faXmark} />
      </Button>
      <Text size="sm" weight="medium" aria-live="polite" className="mr-auto">
        {t('dashboard.selection.count', { count })}
      </Text>
      {sharedCount > 0 && onRemoveFromRecent && (
        <Button variant="outline" size="sm" disabled={isBusy} onClick={onRemoveFromRecent}>
          <Icon icon={faXmark} />
          {t('dashboard.selection.remove', { count: sharedCount })}
        </Button>
      )}
      {ownedCount > 0 && (
        <>
          <Button variant="outline" size="sm" disabled={isBusy} onClick={onMove}>
            <Icon icon={faFolderTree} />
            {t('move.action')}
          </Button>
          <Button variant="destructive-outline" size="sm" disabled={isBusy} onClick={onTrash}>
            <Icon icon={faTrashCan} />
            {t('trash.moveMany', { count: ownedCount })}
          </Button>
        </>
      )}
    </div>
  );
}
