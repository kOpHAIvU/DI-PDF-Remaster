import { faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { Avatar, AvatarFallback, Button, cn, Icon } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { CHANGE_LABEL_KEYS, CHIP_CLASS, CHIP_SIGN } from './constants';
import { HistoryEntryItemProps } from './types';
import { changeChips, initialsOf, kindLabel, timeRange } from '../../historyFormat';

/**
 * One timeline entry (plan 7.5): avatar on the connecting line, who ("You" for yourself), the time range, a summary
 * and change chips. Selecting it previews that version and lists its changes; a deleted annotation that isn't back
 * has Restore.
 */
export function HistoryEntryItem({
  entry,
  current,
  expanded,
  busy,
  meId,
  liveIds,
  onSelect,
  onRestoreOne,
}: HistoryEntryItemProps) {
  const { t, i18n } = useTranslation();
  const mine = !!meId && entry.userId === meId;
  const name = mine ? t('viewer.history.you') : (entry.userName ?? t('viewer.history.someone'));
  const chips = changeChips(entry, t);
  const total = entry.changes.length;

  return (
    <li className="relative flex gap-3 pb-4 pl-1 before:absolute before:top-9 before:bottom-0 before:left-[19px] before:w-px before:bg-border last:before:hidden">
      <Avatar className="size-8 shrink-0">
        <AvatarFallback className="text-xs">{entry.userName ? initialsOf(entry.userName) : '?'}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <button
          type="button"
          aria-expanded={expanded}
          aria-current={expanded || undefined}
          disabled={busy}
          onClick={onSelect}
          className={cn(
            'flex flex-col gap-1 rounded-md p-2 -m-2 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            expanded ? 'bg-accent text-accent-foreground' : 'hover:bg-muted',
          )}
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold">{name}</span>
            <span className={cn('shrink-0 text-xs', expanded ? 'text-accent-foreground' : 'text-muted-foreground')}>
              {timeRange(entry, i18n.language)}
            </span>
          </span>
          <span className={cn('text-xs', expanded ? 'text-accent-foreground' : 'text-muted-foreground')}>
            {t('viewer.history.summary', { count: total })}
            {current && <span className="font-medium text-success"> · {t('viewer.history.current')}</span>}
          </span>
          <span className="flex flex-wrap gap-1">
            {chips.map((chip) => (
              <span key={chip.key} className={cn('rounded px-1.5 py-0.5 text-xs font-medium', CHIP_CLASS[chip.tone])}>
                {CHIP_SIGN[chip.tone]} {chip.label}
                {chip.count > 1 && ` ×${chip.count}`}
              </span>
            ))}
          </span>
        </button>

        {expanded && (
          <ul className="flex flex-col gap-1 pt-1" aria-label={t('viewer.history.changesLabel')}>
            {entry.changes.map((change) => (
              <li key={change.revisionId} className="flex items-center justify-between gap-2 text-xs">
                <span className="min-w-0 truncate">
                  {t(CHANGE_LABEL_KEYS[change.type], {
                    kind: kindLabel(change.subtype, t).toLocaleLowerCase(i18n.language),
                    page: change.page,
                  })}
                </span>
                {change.type === 'delete' && !liveIds.has(change.annotationId) && (
                  <Button variant="outline" size="xs" disabled={busy} onClick={() => onRestoreOne(change)}>
                    <Icon icon={faRotateLeft} />
                    {t('viewer.history.restoreOne')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
