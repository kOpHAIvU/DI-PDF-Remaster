import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ACCESS, RecentDocument, RecentSharing } from '~/services/types';

import { AccessBadge } from '../components/AccessBadge';
import { VIEW_STORAGE_KEY } from '../components/constants';
import { SelectionBar } from '../components/SelectionBar';
import { SharingSummary } from '../components/SharingSummary';
import { useDocumentSelection } from '../hooks/useDocumentSelection';
import { useDocumentView } from '../hooks/useDocumentView';

vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
    i18n: { language: 'en' },
  }),
}));

const row = (overrides: Partial<RecentDocument> = {}): RecentDocument => ({
  fileId: 'f1',
  fileName: 'Q3 Financial Report.pdf',
  fileSize: 820_000,
  openedAt: '2026-12-04T02:14:00.000Z',
  access: ACCESS.OWNER,
  owner: { id: 'u1', fullName: 'Gia Bao', avatar: null },
  sharing: { kind: 'private', peopleCount: 0, people: [] },
  thumbnailUrl: null,
  ...overrides,
});

describe('AccessBadge', () => {
  it('shows Owner without naming the owner', () => {
    render(<AccessBadge row={row()} />);
    expect(screen.getByText('dashboard.access.owner')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([
    [ACCESS.EDIT, 'dashboard.access.edit'],
    [ACCESS.VIEW, 'dashboard.access.view'],
  ] as const)('shows %s with the owner for files shared with you', (access, label) => {
    render(<AccessBadge row={row({ access })} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveAccessibleName(expect.stringContaining('Gia Bao'));
  });
});

describe('SharingSummary', () => {
  const sharing = (overrides: Partial<RecentSharing>): RecentSharing => ({
    kind: 'private',
    peopleCount: 0,
    people: [],
    ...overrides,
  });

  it('shows Private', () => {
    render(<SharingSummary sharing={sharing({})} />);
    expect(screen.getByText('dashboard.share.private')).toBeInTheDocument();
  });

  it('shows Anyone with the link', () => {
    render(<SharingSummary sharing={sharing({ kind: 'link', peopleCount: 2 })} />);
    expect(screen.getByText('dashboard.share.link')).toBeInTheDocument();
  });

  it('shows the people count and at most 3 avatars', () => {
    const people = ['A', 'B', 'C', 'D'].map((fullName) => ({ fullName, avatar: null }));
    const { container } = render(<SharingSummary sharing={sharing({ kind: 'people', peopleCount: 5, people })} />);
    expect(screen.getByText('dashboard.share.people {"count":5}')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="avatar"]')).toHaveLength(3);
  });
});

describe('useDocumentView', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts with the grid', () => {
    const { result } = renderHook(() => useDocumentView());
    expect(result.current.view).toBe('grid');
  });

  it('remembers the choice on this browser', () => {
    const first = renderHook(() => useDocumentView());
    act(() => first.result.current.setView('list'));
    expect(first.result.current.view).toBe('list');
    expect(window.localStorage.getItem(VIEW_STORAGE_KEY)).toBe('list');

    expect(renderHook(() => useDocumentView()).result.current.view).toBe('list');
  });

  it('ignores an unknown stored value', () => {
    window.localStorage.setItem(VIEW_STORAGE_KEY, 'mosaic');
    expect(renderHook(() => useDocumentView()).result.current.view).toBe('grid');
  });

  it('still switches when storage is blocked', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useDocumentView());
    act(() => result.current.setView('list'));
    expect(result.current.view).toBe('list');
    setItem.mockRestore();
  });
});

describe('useDocumentSelection', () => {
  const rows = [row({ fileId: 'a' }), row({ fileId: 'b', access: ACCESS.VIEW }), row({ fileId: 'c' })];

  it('toggles single files and reports a partial header state', () => {
    const { result } = renderHook(() => useDocumentSelection(rows));
    expect(result.current.isSelecting).toBe(false);

    act(() => result.current.toggle('a'));
    expect(result.current.isSelecting).toBe(true);
    expect(result.current.isSelected('a')).toBe(true);
    expect(result.current.allState).toBe('indeterminate');

    act(() => result.current.toggle('a'));
    expect(result.current.isSelecting).toBe(false);
  });

  it('selects every loaded file, then clears them all', () => {
    const { result } = renderHook(() => useDocumentSelection(rows));
    act(() => result.current.toggleAll());
    expect(result.current.selectedRows).toHaveLength(3);
    expect(result.current.allState).toBe(true);

    act(() => result.current.toggleAll());
    expect(result.current.selectedRows).toHaveLength(0);
  });

  it('forgets files that left the list', () => {
    const { result, rerender } = renderHook(({ list }) => useDocumentSelection(list), { initialProps: { list: rows } });
    act(() => result.current.toggleAll());
    rerender({ list: rows.slice(0, 1) });
    expect(result.current.selectedRows.map((r) => r.fileId)).toEqual(['a']);
  });

  it('clears on Escape', () => {
    const { result } = renderHook(() => useDocumentSelection(rows));
    act(() => result.current.toggle('a'));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(result.current.isSelecting).toBe(false);
  });
});

describe('SelectionBar', () => {
  const props = {
    count: 3,
    isBusy: false,
    onMove: vi.fn(),
    onTrash: vi.fn(),
    onRemoveFromRecent: vi.fn(),
    onMerge: vi.fn(),
    onClear: vi.fn(),
  };

  it('offers Move and Trash for your files and Remove for shared ones, with counts', () => {
    render(<SelectionBar {...props} ownedCount={2} sharedCount={1} />);
    fireEvent.click(screen.getByText('move.action'));
    fireEvent.click(screen.getByText('trash.moveMany {"count":2}'));
    fireEvent.click(screen.getByText('dashboard.selection.remove {"count":1}'));
    expect(props.onMove).toHaveBeenCalled();
    expect(props.onTrash).toHaveBeenCalled();
    expect(props.onRemoveFromRecent).toHaveBeenCalled();
  });

  it('hides an action nothing selected can take', () => {
    render(<SelectionBar {...props} ownedCount={0} sharedCount={3} />);
    expect(screen.queryByText(/trash\.moveMany/)).not.toBeInTheDocument();
    expect(screen.queryByText('move.action')).not.toBeInTheDocument();
  });

  it('offers Merge for 2 to 10 files, whoever owns them', () => {
    const { rerender } = render(<SelectionBar {...props} count={1} ownedCount={0} sharedCount={1} />);
    expect(screen.queryByText(/merge\.toolbar\.merge/)).not.toBeInTheDocument();

    rerender(<SelectionBar {...props} count={3} ownedCount={0} sharedCount={3} />);
    fireEvent.click(screen.getByText('merge.toolbar.merge {"count":3}'));
    expect(props.onMerge).toHaveBeenCalledTimes(1);
  });

  it('keeps Merge visible but unusable past 10 files', () => {
    const onMerge = vi.fn();
    render(<SelectionBar {...props} onMerge={onMerge} count={11} ownedCount={11} sharedCount={0} />);
    const button = screen.getByText('merge.toolbar.merge {"count":11}').closest('button');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button!);
    expect(onMerge).not.toHaveBeenCalled();
  });

  it('has no Remove outside Recent', () => {
    render(<SelectionBar {...props} onRemoveFromRecent={undefined} ownedCount={0} sharedCount={3} />);
    expect(screen.queryByText(/dashboard\.selection\.remove/)).not.toBeInTheDocument();
  });
});
