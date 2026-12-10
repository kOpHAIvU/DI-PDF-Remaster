import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { AnnotationInfo, PdfEngine } from '~/lib/pdf-engine';

import {
  EXCERPT_MAX_CHARS,
  KIND_GROUP_BY_KIND,
  KIND_GROUPS,
  LIST_REFRESH_MS,
  NO_FILTERS,
} from '../components/ReviewPanel/constants';
import { AnnotationFilters, AnnotationListState, KindGroup, PageGroup } from '../components/ReviewPanel/types';
import { MARKUP_KINDS } from '../constants';

const cut = (text: string) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > EXCERPT_MAX_CHARS ? `${flat.slice(0, EXCERPT_MAX_CHARS - 1)}…` : flat;
};

const excerptKey = (item: AnnotationInfo) => `${item.id}:${item.modified ?? ''}`;

/**
 * The Review panel's Annotations tab (plan 5.3): every annotation on the document, kept live from the engine's
 * `annotations` event (loads, collaborators' rows and the user's own changes), filtered by type, author and text.
 * `active` is whether the panel is open: excerpts of text markups are read only then, and "New" counts from the
 * moment it opened.
 */
export function useAnnotationList(engine: PdfEngine | null, me: string | null, active: boolean): AnnotationListState {
  // Null until the engine was first read, so "New" never counts what was already there.
  const [read, setRead] = useState<AnnotationInfo[] | null>(null);
  const items = useMemo(() => read ?? [], [read]);
  const [filters, setFilters] = useState<AnnotationFilters>(NO_FILTERS);
  const [markupText, setMarkupText] = useState<ReadonlyMap<string, string>>(new Map());
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!engine) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      timer = undefined;
      setRead(engine.list());
    };
    refresh();
    const off = engine.on('annotations', () => {
      timer ??= setTimeout(refresh, LIST_REFRESH_MS);
    });
    return () => {
      off();
      if (timer) clearTimeout(timer);
    };
  }, [engine]);

  // "New": collaborators' annotations that appeared while the panel was open.
  useEffect(() => {
    if (!active || !read) {
      seen.current = null;
      setNewIds(new Set());
      return;
    }
    const ids = new Set(read.map((item) => item.id));
    if (!seen.current) {
      seen.current = ids;
      return;
    }
    const known = seen.current;
    const arrived = read.filter((item) => !known.has(item.id) && item.author !== me).map((item) => item.id);
    seen.current = ids;
    if (arrived.length > 0) setNewIds((previous) => new Set([...previous, ...arrived]));
  }, [read, active, me]);

  // The document text under highlights and the like, read one at a time (each read borrows the text selection).
  useEffect(() => {
    if (!engine || !active) return undefined;
    const missing = items.filter((item) => MARKUP_KINDS.has(item.kind) && !markupText.has(excerptKey(item)));
    if (missing.length === 0) return undefined;
    let cancelled = false;
    void (async () => {
      const found = new Map<string, string>();
      for (const item of missing) {
        if (cancelled) return;
        found.set(excerptKey(item), cut(await engine.getTextOf(item.id)));
      }
      if (!cancelled) setMarkupText((previous) => new Map([...previous, ...found]));
    })();
    return () => {
      cancelled = true;
    };
  }, [engine, active, items, markupText]);

  const excerpts = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      const text = MARKUP_KINDS.has(item.kind) ? markupText.get(excerptKey(item)) : item.contents;
      if (text) map.set(item.id, cut(text));
    }
    return map;
  }, [items, markupText]);

  const kindCounts = useMemo(() => {
    const counts = Object.fromEntries(KIND_GROUPS.map((group) => [group.id, 0])) as Record<KindGroup, number>;
    for (const item of items) {
      const group = KIND_GROUP_BY_KIND[item.kind];
      if (group) counts[group] += 1;
    }
    return counts;
  }, [items]);

  const authors = useMemo(
    () =>
      [...new Set(items.flatMap((item) => (item.author && item.author !== me ? [item.author] : [])))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [items, me],
  );

  const groups = useMemo(() => {
    const query = filters.query.trim().toLocaleLowerCase();
    const shown = items.filter((item) => {
      if (filters.kind && KIND_GROUP_BY_KIND[item.kind] !== filters.kind) return false;
      if (filters.author && item.author !== filters.author) return false;
      if (!query) return true;
      const haystack = `${excerpts.get(item.id) ?? ''} ${item.author ?? ''}`.toLocaleLowerCase();
      return haystack.includes(query);
    });
    const byPage: PageGroup[] = [];
    for (const item of shown) {
      const last = byPage[byPage.length - 1];
      if (last?.page === item.page) last.items.push(item);
      else byPage.push({ page: item.page, items: [item] });
    }
    return byPage;
  }, [items, filters, excerpts]);

  const clearFilters = useCallback(() => setFilters(NO_FILTERS), []);
  const activeFilterCount = (filters.kind ? 1 : 0) + (filters.author ? 1 : 0);

  return {
    items,
    groups,
    shownCount: groups.reduce((sum, group) => sum + group.items.length, 0),
    excerpts,
    newIds,
    filters,
    setFilters,
    clearFilters,
    activeFilterCount,
    kindCounts,
    authors,
    me,
  };
}
