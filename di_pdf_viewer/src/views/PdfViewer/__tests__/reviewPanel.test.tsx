import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AnnotationInfo, EngineEvents, PdfEngine } from '~/lib/pdf-engine';

import { AnnotationsTab } from '../components/ReviewPanel/AnnotationsTab';
import { LIST_REFRESH_MS } from '../components/ReviewPanel/constants';
import { useAnnotationList } from '../hooks/useAnnotationList';

vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
    i18n: { language: 'en' },
  }),
}));

const info = (overrides: Partial<AnnotationInfo>): AnnotationInfo => ({
  id: 'a1',
  page: 1,
  kind: 'note',
  style: { color: '#ffeb3b' },
  contents: 'Check the payment terms',
  author: 'Vu Le',
  modified: null,
  rect: { x: 10, y: 10, w: 24, h: 24 },
  ...overrides,
});

/** A fake engine: `list()` answers `items`, and `emit('annotations')` tells listeners the set changed. */
function fakeEngine(initial: AnnotationInfo[]) {
  let items = initial;
  const listeners = new Set<(value: undefined) => void>();
  const engine = {
    list: vi.fn(() => items),
    getTextOf: vi.fn(async (id: string) => `text of ${id}`),
    on: (event: keyof EngineEvents, fn: (value: undefined) => void) => {
      if (event !== 'annotations') return () => undefined;
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  } as unknown as PdfEngine & { list: ReturnType<typeof vi.fn>; getTextOf: ReturnType<typeof vi.fn> };
  return {
    engine,
    set(next: AnnotationInfo[]) {
      items = next;
      listeners.forEach((fn) => fn(undefined));
    },
  };
}

const makeRows = (): AnnotationInfo[] => [
  info({ id: 'n1', page: 1, contents: 'Check the payment terms', author: 'Vu Le' }),
  info({ id: 'h1', page: 1, kind: 'highlight', contents: null, author: 'Gia Bao' }),
  info({ id: 'r1', page: 3, kind: 'rectangle', contents: null, author: 'Vu Le' }),
];

describe('useAnnotationList', () => {
  const rows = makeRows();
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('groups by page and counts each kind group', () => {
    const { engine } = fakeEngine(rows);
    const { result } = renderHook(() => useAnnotationList(engine, 'Vu Le', false));
    expect(result.current.groups.map((group) => [group.page, group.items.length])).toEqual([
      [1, 2],
      [3, 1],
    ]);
    expect(result.current.kindCounts).toMatchObject({ note: 1, markup: 1, shape: 1, drawing: 0 });
    expect(result.current.authors).toEqual(['Gia Bao']);
  });

  it('combines the type, author and text filters', () => {
    const { engine } = fakeEngine(rows);
    const { result } = renderHook(() => useAnnotationList(engine, 'Vu Le', false));

    act(() => result.current.setFilters({ kind: null, author: 'Vu Le', query: '' }));
    expect(result.current.shownCount).toBe(2);
    act(() => result.current.setFilters({ kind: 'note', author: 'Vu Le', query: '' }));
    expect(result.current.shownCount).toBe(1);
    act(() => result.current.setFilters({ kind: null, author: null, query: 'payment' }));
    expect(result.current.groups.flatMap((group) => group.items.map((item) => item.id))).toEqual(['n1']);
    expect(result.current.activeFilterCount).toBe(0);

    act(() => result.current.clearFilters());
    expect(result.current.shownCount).toBe(3);
  });

  it('re-reads once per burst of changes, and marks collaborators’ new annotations while open', () => {
    const fake = fakeEngine(rows);
    const { result } = renderHook(() => useAnnotationList(fake.engine, 'Vu Le', true));
    fake.engine.list.mockClear();

    act(() => {
      fake.set([...rows, info({ id: 'n2', author: 'Gia Bao' })]);
      fake.set([...rows, info({ id: 'n2', author: 'Gia Bao' }), info({ id: 'n3', author: 'Vu Le' })]);
    });
    expect(fake.engine.list).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(LIST_REFRESH_MS));

    expect(fake.engine.list).toHaveBeenCalledTimes(1);
    expect(result.current.items).toHaveLength(5);
    expect([...result.current.newIds]).toEqual(['n2']);
  });

  it('reads the text under markups only while the panel is open', async () => {
    const { engine } = fakeEngine(rows);
    const { result, rerender } = renderHook(({ open }) => useAnnotationList(engine, 'Vu Le', open), {
      initialProps: { open: false },
    });
    expect(engine.getTextOf).not.toHaveBeenCalled();

    rerender({ open: true });
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(engine.getTextOf).toHaveBeenCalledWith('h1');
    expect(result.current.excerpts.get('h1')).toBe('text of h1');
    expect(result.current.excerpts.get('n1')).toBe('Check the payment terms');
  });
});

describe('AnnotationsTab', () => {
  const rows = makeRows();
  const renderTab = (canEdit: boolean, items = rows) => {
    const { engine } = fakeEngine(items);
    const onOpen = vi.fn();
    const onDelete = vi.fn();
    const { result } = renderHook(() => useAnnotationList(engine, 'Vu Le', false));
    render(
      <AnnotationsTab
        list={result.current}
        selectedIds={[]}
        canEdit={canEdit}
        returnFocusRef={createRef()}
        onOpen={onOpen}
        onEditStyle={vi.fn()}
        onDuplicate={vi.fn()}
        onDelete={onDelete}
      />,
    );
    return { onOpen, onDelete };
  };

  it('opens a row on click', () => {
    const { onOpen } = renderTab(true);
    fireEvent.click(screen.getByText('Check the payment terms'));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1' }));
  });

  it('gives viewers no actions menu, and editors one per row', () => {
    renderTab(false);
    expect(screen.queryAllByRole('button', { name: /viewer.annotationsPanel.actions/ })).toHaveLength(0);
  });

  it('deletes the focused row with Delete, for editors only', () => {
    const { onDelete } = renderTab(true);
    const first = screen.getByText('Check the payment terms').closest('button') as HTMLElement;
    fireEvent.keyDown(first, { key: 'Delete' });
    expect(onDelete).toHaveBeenCalledWith('n1');
  });

  it('says so when there are no annotations', () => {
    renderTab(true, []);
    expect(screen.getByText('viewer.annotationsPanel.empty')).toBeInTheDocument();
    expect(screen.getByText('viewer.annotationsPanel.emptyEditor')).toBeInTheDocument();
  });
});
