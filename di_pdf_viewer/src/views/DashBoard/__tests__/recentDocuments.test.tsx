import { act, render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ACCESS, RecentDocument, RecentSharing } from '~/services/types';

import { AccessBadge } from '../components/AccessBadge';
import { VIEW_STORAGE_KEY } from '../components/constants';
import { SharingSummary } from '../components/SharingSummary';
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
  owner: { id: 'u1', fullName: 'Lan Nguyen', avatar: null },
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
    expect(screen.getByRole('button')).toHaveAccessibleName(expect.stringContaining('Lan Nguyen'));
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
