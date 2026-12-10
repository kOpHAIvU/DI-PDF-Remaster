import { faClockRotateLeft } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
  Spinner,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { HistoryEntryItem } from './HistoryEntryItem';
import { HistoryTabProps } from './types';
import { groupByDay } from '../../historyFormat';

/**
 * The History tab (plan 7.5): a timeline grouped by day, newest first; the newest entry is "Current". Selecting an
 * older entry previews it; Load more pages back.
 */
export function HistoryTab({ history, previewId, busy, meId, liveIds, onSelect, onRestoreOne }: HistoryTabProps) {
  const { t, i18n } = useTranslation();
  const days = groupByDay(history.entries, t, i18n.language);
  const currentId = history.entries[0]?.id;

  if (history.failed && history.entries.length === 0) {
    return (
      <div className="px-3">
        <Alert variant="destructive">
          <AlertDescription className="flex flex-col items-start gap-2">
            {t('viewer.history.loadFailed')}
            <Button variant="outline" size="sm" onClick={() => void history.reload()}>
              {t('viewer.history.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!history.loaded) {
    return (
      <div className="flex justify-center py-10" role="status" aria-label={t('common.loading')}>
        <Spinner />
      </div>
    );
  }

  if (history.entries.length === 0) {
    return (
      <Empty className="border-0 py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon={faClockRotateLeft} />
          </EmptyMedia>
          <EmptyTitle>{t('viewer.history.empty')}</EmptyTitle>
          <EmptyDescription>{t('viewer.history.emptyHint')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
      {days.map((day) => (
        <section key={day.label} aria-label={day.label}>
          <h3 className="sticky top-0 z-10 bg-card py-1.5 text-xs font-medium text-muted-foreground">{day.label}</h3>
          <ol className="pt-1">
            {day.entries.map((entry) => (
              <HistoryEntryItem
                key={entry.id}
                entry={entry}
                current={entry.id === currentId}
                expanded={entry.id === previewId}
                busy={busy}
                meId={meId}
                liveIds={liveIds}
                onSelect={() => onSelect(entry)}
                onRestoreOne={onRestoreOne}
              />
            ))}
          </ol>
        </section>
      ))}
      {history.nextCursor && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          disabled={history.loading}
          onClick={() => void history.loadMore()}
        >
          {history.loading && <Spinner />}
          {t('viewer.history.loadMore')}
        </Button>
      )}
      {history.failed && (
        <p className="pt-2 text-xs text-destructive" role="alert">
          {t('viewer.history.loadFailed')}
        </p>
      )}
    </div>
  );
}
