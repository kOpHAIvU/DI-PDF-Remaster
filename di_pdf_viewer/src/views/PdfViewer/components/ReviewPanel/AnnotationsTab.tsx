import { faMagnifyingGlass, faNoteSticky } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
  Input,
} from '@vulh/dsys';
import { KeyboardEvent, useEffect, useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { AnnotationFilterMenu } from './AnnotationFilterMenu';
import { AnnotationRow } from './AnnotationRow';
import { AnnotationsTabProps } from './types';

/**
 * The Annotations tab (plan 5.4): search, Filter, then the list under "Page n" headings. ↑ ↓ move between rows, Enter
 * goes to one, Delete deletes it (editors), Esc returns to the Review button.
 */
export function AnnotationsTab({
  list,
  selectedIds,
  canEdit,
  returnFocusRef,
  onOpen,
  onEditStyle,
  onDuplicate,
  onDelete,
}: AnnotationsTabProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const rows = list.groups.flatMap((group) => group.items);
  const rowIds = rows.map((item) => item.id);
  const firstSelected = selectedIds.find((id) => rowIds.includes(id));
  const tabStop = (focusedId && rowIds.includes(focusedId) ? focusedId : firstSelected) ?? rowIds[0];

  // Selecting on the page brings its row into view.
  useEffect(() => {
    if (!firstSelected) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-annotation-row="${CSS.escape(firstSelected)}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [firstSelected]);

  // Announced after the user filters, not on every collaborator's change (plan 5.5).
  const { filters, shownCount } = list;
  const shownRef = useRef(shownCount);
  shownRef.current = shownCount;
  const firstFilters = useRef(filters);
  useEffect(() => {
    if (filters === firstFilters.current) return;
    setAnnouncement(t('viewer.annotationsPanel.shown', { count: shownRef.current }));
  }, [filters, t]);

  const focusRow = (id: string | undefined) => {
    if (!id) return;
    setFocusedId(id);
    listRef.current?.querySelector<HTMLElement>(`[data-annotation-row="${CSS.escape(id)}"]`)?.focus();
  };

  const handleKeyDown = (id: string) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = rowIds.indexOf(id);
    if (event.key === 'ArrowDown') focusRow(rowIds[Math.min(rowIds.length - 1, index + 1)]);
    else if (event.key === 'ArrowUp') focusRow(rowIds[Math.max(0, index - 1)]);
    else if (event.key === 'Home') focusRow(rowIds[0]);
    else if (event.key === 'End') focusRow(rowIds[rowIds.length - 1]);
    else if (canEdit && (event.key === 'Delete' || event.key === 'Backspace')) {
      onDelete(id);
      focusRow(rowIds[index + 1] ?? rowIds[index - 1]);
    } else if (event.key === 'Escape') returnFocusRef.current?.focus();
    else return;
    // The viewer's own keys (Delete, Esc) must not act on the page too.
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2 px-3">
        <div className="relative min-w-0 flex-1">
          <Icon
            icon={faMagnifyingGlass}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={list.filters.query}
            onChange={(event) => list.setFilters({ ...list.filters, query: event.target.value })}
            placeholder={t('viewer.annotationsPanel.search')}
            aria-label={t('viewer.annotationsPanel.search')}
            className="h-8 pl-8"
          />
        </div>
        <AnnotationFilterMenu
          filters={list.filters}
          kindCounts={list.kindCounts}
          authors={list.authors}
          me={list.me}
          activeCount={list.activeFilterCount}
          onChange={list.setFilters}
        />
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {list.items.length === 0 && (
        <Empty className="border-0 py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={faNoteSticky} />
            </EmptyMedia>
            <EmptyTitle>{t('viewer.annotationsPanel.empty')}</EmptyTitle>
            <EmptyDescription>
              {canEdit ? t('viewer.annotationsPanel.emptyEditor') : t('viewer.annotationsPanel.emptyViewer')}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {list.items.length > 0 && rows.length === 0 && (
        <Empty className="border-0 py-10">
          <EmptyHeader>
            <EmptyTitle>{t('viewer.annotationsPanel.noMatch')}</EmptyTitle>
            <EmptyDescription>{t('viewer.annotationsPanel.noMatchHint')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              {t('viewer.annotationsPanel.clearFilters')}
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {rows.length > 0 && (
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {list.groups.map((group) => (
            <section key={group.page} aria-labelledby={`review-page-${group.page}`} className="pb-2">
              <h3
                id={`review-page-${group.page}`}
                className="sticky top-0 z-10 flex items-center justify-between bg-card px-2 py-1.5 text-xs font-medium text-muted-foreground"
              >
                {t('viewer.annotationsPanel.page', { page: group.page })}
                <span className="tabular-nums">{group.items.length}</span>
              </h3>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <AnnotationRow
                    key={item.id}
                    annotation={item}
                    excerpt={list.excerpts.get(item.id) ?? null}
                    isNew={list.newIds.has(item.id)}
                    selected={selectedIds.includes(item.id)}
                    canEdit={canEdit}
                    tabIndex={item.id === tabStop ? 0 : -1}
                    onOpen={() => {
                      setFocusedId(item.id);
                      onOpen(item);
                    }}
                    onEditStyle={() => onEditStyle(item.id)}
                    onDuplicate={() => onDuplicate(item.id)}
                    onDelete={() => onDelete(item.id)}
                    onKeyDown={handleKeyDown(item.id)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
