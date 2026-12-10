import { faList, faTableCellsLarge } from '@fortawesome/free-solid-svg-icons';
import { Icon, ToggleGroup, ToggleGroupItem } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { DocumentView, ViewToggleProps } from './types';

/** Grid / list switch, at the right of each list page's title (it changes the whole page, folders included). */
export function ViewToggle({ view, onViewChange }: ViewToggleProps) {
  const { t } = useTranslation();
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={view}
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
  );
}
