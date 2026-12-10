import { faFilter } from '@fortawesome/free-solid-svg-icons';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { ALL_FILTER, KIND_GROUPS } from './constants';
import { AnnotationFilterMenuProps, KindGroup } from './types';

/** Filter (plan 5.4): Type and Author, one choice each, with counts. The button shows how many are on. */
export function AnnotationFilterMenu({
  filters,
  kindCounts,
  authors,
  me,
  activeCount,
  onChange,
}: AnnotationFilterMenuProps) {
  const { t } = useTranslation();
  const total = Object.values(kindCounts).reduce((sum, count) => sum + count, 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="shrink-0">
          <Icon icon={faFilter} />
          {t('viewer.annotationsPanel.filter')}
          {activeCount > 0 && (
            <Badge className="h-5 min-w-5 rounded-full px-1 tabular-nums">
              {activeCount}
              <span className="sr-only">{t('viewer.annotationsPanel.filtersOn', { count: activeCount })}</span>
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>{t('viewer.annotationsPanel.filterType')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={filters.kind ?? ALL_FILTER}
          onValueChange={(value) => onChange({ ...filters, kind: value === ALL_FILTER ? null : (value as KindGroup) })}
        >
          <DropdownMenuRadioItem value={ALL_FILTER}>
            <span className="flex-1">{t('viewer.annotationsPanel.allTypes')}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{total}</span>
          </DropdownMenuRadioItem>
          {KIND_GROUPS.map((group) => (
            <DropdownMenuRadioItem key={group.id} value={group.id} disabled={kindCounts[group.id] === 0}>
              <Icon icon={group.icon} />
              <span className="flex-1">{t(group.labelKey)}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{kindCounts[group.id]}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t('viewer.annotationsPanel.filterAuthor')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={filters.author ?? ALL_FILTER}
          onValueChange={(value) => onChange({ ...filters, author: value === ALL_FILTER ? null : value })}
        >
          <DropdownMenuRadioItem value={ALL_FILTER}>{t('viewer.annotationsPanel.everyone')}</DropdownMenuRadioItem>
          {me && <DropdownMenuRadioItem value={me}>{t('viewer.annotationsPanel.you')}</DropdownMenuRadioItem>}
          {authors.map((author) => (
            <DropdownMenuRadioItem key={author} value={author}>
              <span className="truncate">{author}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
