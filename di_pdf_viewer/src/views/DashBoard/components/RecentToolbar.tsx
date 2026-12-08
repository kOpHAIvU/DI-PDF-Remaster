import { faArrowDown, faArrowUp, faList, faTableCellsLarge } from '@fortawesome/free-solid-svg-icons';
import { Button, Icon, ToggleGroup, ToggleGroupItem } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { DocumentView, RecentToolbarProps } from './types';

/** Sort by last opened (newest/oldest) and the grid/list switch. */
export function RecentToolbar({ isDesc, onToggleSort, view, onViewChange }: RecentToolbarProps) {
  const { t } = useTranslation();
  const field = t('dashboard.lastOpened');

  return (
    <div className="mb-3 flex items-center justify-end gap-2">
      <Button variant="ghost" size="sm" onClick={onToggleSort} aria-label={t('dashboard.sortBy', { field })}>
        {field}
        <Icon icon={isDesc ? faArrowDown : faArrowUp} size="xs" />
      </Button>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={view}
        // Radix sends '' when the active item is clicked again; keep the current view then.
        onValueChange={(value) => value && onViewChange(value as DocumentView)}
        aria-label={t('dashboard.view.label')}
      >
        <ToggleGroupItem value="grid" aria-label={t('dashboard.view.grid')}>
          <Icon icon={faTableCellsLarge} />
        </ToggleGroupItem>
        <ToggleGroupItem value="list" aria-label={t('dashboard.view.list')}>
          <Icon icon={faList} />
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
