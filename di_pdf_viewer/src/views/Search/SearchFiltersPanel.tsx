import {
  Checkbox,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@vulh/dsys';
import { useMemo } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { OwnerFilter, SearchFilters } from '~/services/types';
import { folderPath, indexFolders } from '~/utils/folderTree';

import { EVERYWHERE, MODIFIED_SELECT_OPTIONS, SEARCH_IN_OPTIONS } from './constants';
import { SearchFiltersPanelProps } from './types';

/** The filter groups (design spec 6.3). Every change updates the URL and searches again; there's no Apply. */
export function SearchFiltersPanel({ filters, ownerCounts, folders, onChange }: SearchFiltersPanelProps) {
  const { t } = useTranslation();
  const index = useMemo(() => indexFolders(folders), [folders]);
  const ordered = useMemo(
    () =>
      folders
        .map((folder) => ({ folder, path: folderPath(folder.id, index) }))
        .sort((a, b) =>
          a.path
            .map((p) => p.name)
            .join('/')
            .localeCompare(b.path.map((p) => p.name).join('/')),
        ),
    [folders, index],
  );
  const legend = 'mb-2 text-xs font-semibold text-muted-foreground';

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className={legend}>{t('filters.searchIn')}</legend>
        <div className="flex flex-col gap-2">
          {SEARCH_IN_OPTIONS.map((option) => {
            const checked = filters.in.includes(option.value);
            return (
              <Label key={option.value} className="flex items-center gap-2 font-normal">
                <Checkbox
                  checked={checked}
                  // At least one stays on.
                  disabled={checked && filters.in.length === 1}
                  onCheckedChange={(value) =>
                    onChange({
                      in: value ? [...filters.in, option.value] : filters.in.filter((item) => item !== option.value),
                    })
                  }
                />
                {t(option.labelKey)}
              </Label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className={legend}>{t('filters.owner')}</legend>
        <RadioGroup value={filters.owner} onValueChange={(value) => onChange({ owner: value as OwnerFilter })}>
          {(
            [
              ['any', 'filters.anyone', ownerCounts ? ownerCounts.me + ownerCounts.others : null],
              ['me', 'filters.ownedByMe', ownerCounts?.me ?? null],
              ['others', 'filters.sharedWithMe', ownerCounts?.others ?? null],
            ] as const
          ).map(([value, labelKey, count]) => (
            <Label key={value} className="flex items-center gap-2 font-normal">
              <RadioGroupItem value={value} />
              <span className="flex-1">{t(labelKey)}</span>
              {count !== null && <span className="text-xs text-muted-foreground">{count}</span>}
            </Label>
          ))}
        </RadioGroup>
      </fieldset>

      <fieldset>
        <legend className={legend}>{t('filters.modified')}</legend>
        <Select
          value={filters.modified ?? 'any'}
          onValueChange={(value) =>
            onChange({ modified: value === 'any' ? undefined : (value as SearchFilters['modified']) })
          }
        >
          <SelectTrigger className="w-full" aria-label={t('filters.modified')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODIFIED_SELECT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {t(option.labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </fieldset>

      <fieldset>
        <legend className={legend}>{t('filters.location')}</legend>
        <Select
          value={filters.folderId ?? EVERYWHERE}
          onValueChange={(value) => onChange({ folderId: value === EVERYWHERE ? undefined : value })}
        >
          <SelectTrigger className="w-full" aria-label={t('filters.location')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={EVERYWHERE}>{t('filters.everywhere')}</SelectItem>
            {ordered.map(({ folder, path }) => (
              <SelectItem key={folder.id} value={folder.id}>
                <span style={{ paddingLeft: (path.length - 1) * 12 }}>{folder.name}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </fieldset>

      <Label className="flex items-center gap-2 font-normal">
        <Checkbox checked={filters.starred} onCheckedChange={(value) => onChange({ starred: value === true })} />
        {t('filters.starredOnly')}
      </Label>
    </div>
  );
}
