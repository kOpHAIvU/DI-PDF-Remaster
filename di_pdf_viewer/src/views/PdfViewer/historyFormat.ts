import { kindOfSubtype } from '~/lib/pdf-engine';
import { HistoryEntry } from '~/services/types';

import { CHANGE_TONE, KIND_LABEL_KEYS, MS_PER_DAY } from './components/ReviewPanel/constants';
import { ChangeChip, HistoryDay } from './components/ReviewPanel/types';

type Translate = (key: string, options?: Record<string, unknown>) => string;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Entries under "Today", "Yesterday", then dates (plan 7.5). Entries come newest first. */
export function groupByDay(entries: HistoryEntry[], t: Translate, lang: string, now = new Date()): HistoryDay[] {
  const days: HistoryDay[] = [];
  for (const entry of entries) {
    const date = new Date(entry.to);
    const ago = Math.round((startOfDay(now) - startOfDay(date)) / MS_PER_DAY);
    let label: string;
    if (ago === 0) label = t('viewer.history.today');
    else if (ago === 1) label = t('viewer.history.yesterday');
    else label = new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(date);
    const last = days[days.length - 1];
    if (last?.label === label) last.entries.push(entry);
    else days.push({ label, entries: [entry] });
  }
  return days;
}

/** The kind an engine subtype is, by name ("Highlight", "Note"). */
export const kindLabel = (subtype: string | null, t: Translate) => t(KIND_LABEL_KEYS[kindOfSubtype(subtype)]);

/** One chip per change type and kind: "+ Highlight ×2", "− Note". */
export function changeChips(entry: HistoryEntry, t: Translate): ChangeChip[] {
  const chips = new Map<string, ChangeChip>();
  for (const change of entry.changes) {
    const tone = CHANGE_TONE[change.type];
    const label = kindLabel(change.subtype, t);
    const key = `${tone}:${label}`;
    const chip = chips.get(key);
    if (chip) chip.count += 1;
    else chips.set(key, { key, label, tone, count: 1 });
  }
  return [...chips.values()];
}

/** "14:05" or "14:05–14:12". */
export function timeRange(entry: HistoryEntry, lang: string) {
  const format = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' });
  const from = format.format(new Date(entry.from));
  const to = format.format(new Date(entry.to));
  return from === to ? to : `${from}–${to}`;
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
