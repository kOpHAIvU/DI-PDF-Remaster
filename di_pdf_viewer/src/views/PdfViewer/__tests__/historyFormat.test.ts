import { describe, expect, it } from 'vitest';

import { HistoryEntry } from '~/services/types';

import { changeChips, groupByDay, initialsOf } from '../historyFormat';

const t = (key: string) => key;

const entry = (overrides: Partial<HistoryEntry>): HistoryEntry => ({
  id: 'e1',
  userId: 'u1',
  userName: 'Vu Le',
  from: '2026-12-10T07:05:00.000Z',
  to: '2026-12-10T07:12:00.000Z',
  counts: { created: 0, updated: 0, deleted: 0, restored: 0 },
  kinds: [],
  pages: [1],
  batchIds: ['b1'],
  changes: [],
  ...overrides,
});

describe('groupByDay', () => {
  it('puts entries under Today, Yesterday, then a date', () => {
    const now = new Date('2026-12-10T12:00:00');
    const days = groupByDay(
      [
        entry({ id: 'a', to: new Date('2026-12-10T09:00:00').toISOString() }),
        entry({ id: 'b', to: new Date('2026-12-10T08:00:00').toISOString() }),
        entry({ id: 'c', to: new Date('2026-12-09T08:00:00').toISOString() }),
        entry({ id: 'd', to: new Date('2026-12-01T08:00:00').toISOString() }),
      ],
      t,
      'en',
      now,
    );
    expect(days.map((day) => [day.label, day.entries.map((item) => item.id)])).toEqual([
      ['viewer.history.today', ['a', 'b']],
      ['viewer.history.yesterday', ['c']],
      ['Dec 1, 2026', ['d']],
    ]);
  });
});

describe('changeChips', () => {
  it('counts each kind per sign: added, removed, changed', () => {
    const chips = changeChips(
      entry({
        changes: [
          { revisionId: 'r1', annotationId: 'a1', type: 'create', page: 1, subtype: 'highlight' },
          { revisionId: 'r2', annotationId: 'a2', type: 'create', page: 1, subtype: 'highlight' },
          { revisionId: 'r3', annotationId: 'a3', type: 'delete', page: 2, subtype: 'text' },
          { revisionId: 'r4', annotationId: 'a4', type: 'update', page: 2, subtype: 'ink' },
        ],
      }),
      t,
    );
    expect(chips.map(({ tone, label, count }) => [tone, label, count])).toEqual([
      ['added', 'shortcuts.items.highlight', 2],
      ['removed', 'shortcuts.items.note', 1],
      ['changed', 'viewer.annotationsPanel.kindNames.ink', 1],
    ]);
  });
});

describe('initialsOf', () => {
  it('takes the first letters of the first two words', () => {
    expect(initialsOf('Gia Bao')).toBe('GB');
    expect(initialsOf('vu')).toBe('V');
  });
});
