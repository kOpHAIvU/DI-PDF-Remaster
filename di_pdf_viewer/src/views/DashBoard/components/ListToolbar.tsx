import { faArrowDown, faArrowUp, faChevronDown, faXmark } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Icon,
  Text,
} from '@vulh/dsys';
import { ReactNode } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { ListSort, ModifiedWindow, OwnerFilter } from '~/services/types';

import { LIST_SORT_OPTIONS, MODIFIED_OPTIONS, OWNER_OPTIONS } from './constants';
import { ListToolbarProps } from './types';

/** Filter chips (Modified, Owner) on the left; sort and the grid/list switch on the right (design spec 5.2). */
export function ListToolbar({
  sort,
  order,
  onSortChange,
  modified,
  onModifiedChange,
  owner,
  onOwnerChange,
  showSort = true,
  sorts,
}: ListToolbarProps) {
  const { t } = useTranslation();
  const sortOptions = sorts ? LIST_SORT_OPTIONS.filter((option) => sorts.includes(option.value)) : LIST_SORT_OPTIONS;
  const sortLabel = t(LIST_SORT_OPTIONS.find((option) => option.value === sort)?.labelKey ?? 'sort.opened');
  const modifiedLabel = MODIFIED_OPTIONS.find((option) => option.value === modified)?.labelKey;
  const ownerLabel = OWNER_OPTIONS.find((option) => option.value === owner)?.labelKey;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {onModifiedChange && (
        <FilterChip
          label={t('filters.modified')}
          value={modifiedLabel ? t(modifiedLabel) : null}
          onClear={() => onModifiedChange(undefined)}
        >
          <DropdownMenuRadioGroup
            value={modified ?? ''}
            onValueChange={(value) => onModifiedChange(value as ModifiedWindow)}
          >
            {MODIFIED_OPTIONS.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {t(option.labelKey)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </FilterChip>
      )}
      {onOwnerChange && (
        <FilterChip
          label={t('filters.owner')}
          value={ownerLabel ? t(ownerLabel) : null}
          onClear={() => onOwnerChange(undefined)}
        >
          <DropdownMenuRadioGroup value={owner ?? ''} onValueChange={(value) => onOwnerChange(value as OwnerFilter)}>
            {OWNER_OPTIONS.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {t(option.labelKey)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </FilterChip>
      )}

      <div className="ml-auto flex items-center gap-2">
        {showSort && (
          <>
            {/* One way to sort (Recent): the field is a label, only the direction changes. */}
            {sortOptions.length === 1 ? (
              <Text size="sm" variant="muted">
                {sortLabel}
              </Text>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" aria-label={t('dashboard.sortBy', { field: sortLabel })}>
                    {sortLabel}
                    <Icon icon={faChevronDown} size="xs" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[180px]">
                  <DropdownMenuRadioGroup
                    value={sort}
                    onValueChange={(value) => {
                      const next = value as ListSort;
                      onSortChange(next, next === 'name' ? 'asc' : 'desc');
                    }}
                  >
                    {sortOptions.map((option) => (
                      <DropdownMenuRadioItem key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t(order === 'asc' ? 'sort.descending' : 'sort.ascending')}
              onClick={() => onSortChange(sort, order === 'asc' ? 'desc' : 'asc')}
            >
              <Icon icon={order === 'asc' ? faArrowUp : faArrowDown} />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** A rounded chip that opens a radio menu; with a value it reads "Owner: Me" and gets an × to clear it. */
function FilterChip({
  label,
  value,
  onClear,
  children,
}: {
  label: string;
  value: string | null;
  onClear: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={
              value ? 'rounded-l-full rounded-r-none border-r-0 bg-accent text-accent-foreground' : 'rounded-full'
            }
          >
            {value ? `${label}: ${value}` : label}
            {!value && <Icon icon={faChevronDown} size="xs" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-[180px]">
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
      {value && (
        <Button
          variant="outline"
          size="sm"
          aria-label={t('filters.clearOne', { name: label })}
          className="rounded-l-none rounded-r-full bg-accent px-2 text-accent-foreground"
          onClick={onClear}
        >
          <Icon icon={faXmark} />
        </Button>
      )}
    </div>
  );
}
