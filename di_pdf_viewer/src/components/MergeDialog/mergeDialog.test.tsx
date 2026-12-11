import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '~/services/apiClient';
import { ACCESS, LibraryItem } from '~/services/types';

import { MergeDialog } from '.';

// A plain function, not a spy, for the failing cases: vitest fails a test whose spy recorded a rejection.
let mergeImpl: (...args: unknown[]) => Promise<unknown> = (..._args) => Promise.resolve(null);

// Radix's scroll lock loads its own copy of React under vitest; the dialog frame isn't what's tested here.
vi.mock('@vulh/dsys', async (importOriginal) => {
  const dsys = await importOriginal<typeof import('@vulh/dsys')>();
  const Pass = ({ children, open = true }: { children?: ReactNode; open?: boolean }) =>
    open ? <div>{children}</div> : null;
  return {
    ...dsys,
    Dialog: Pass,
    DialogContent: Pass,
    DialogHeader: Pass,
    DialogTitle: Pass,
    DialogDescription: Pass,
    DialogFooter: Pass,
  };
});

vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
    i18n: { language: 'en' },
  }),
}));
vi.mock('~/contexts/LibraryContext', () => ({
  useLibrary: () => ({ storage: { used: 1_000_000, limit: 5_000_000 } }),
}));
vi.mock('~/hooks/useAppNavigate', () => ({ useAppNavigate: () => ({ navigate: vi.fn() }) }));
vi.mock('~/hooks/useBreakpoint', () => ({ useBreakpoint: () => ({ isMobile: false }) }));
vi.mock('~/services/pdfService', () => ({ pdfService: { merge: (...args: unknown[]) => mergeImpl(...args) } }));
vi.mock('~/services/documentService', () => ({
  documentService: { getRecentDocuments: vi.fn().mockResolvedValue({ rows: [] }) },
}));

const row = (fileId: string, fileName: string): LibraryItem => ({
  fileId,
  fileName,
  fileSize: 1000,
  openedAt: null,
  access: ACCESS.OWNER,
  owner: { id: 'u1', fullName: 'Vu Le', avatar: null },
  sharing: { kind: 'private', peopleCount: 0, people: [] },
  thumbnailUrl: null,
});

const makeFiles = () => [row('f1', 'Contract.pdf'), row('f2', 'Appendix A.pdf'), row('f3', 'Appendix B.pdf')];

const renderDialog = (initialFiles = makeFiles()) => {
  const onMerged = vi.fn();
  render(
    <MergeDialog open initialFiles={initialFiles} storageLeft={4_000_000} onClose={vi.fn()} onMerged={onMerged} />,
  );
  return { onMerged };
};

const mergeButton = () => screen.getByRole('button', { name: 'merge.merge' });

describe('MergeDialog', () => {
  it('starts from the selection, named after the first file', () => {
    renderDialog();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Contract.pdf'),
      expect.stringContaining('Appendix A.pdf'),
      expect.stringContaining('Appendix B.pdf'),
    ]);
    expect(screen.getByLabelText('merge.name')).toHaveValue('merge.defaultName {"name":"Contract"}');
  });

  it('reorders with the Move buttons and says where the file went', () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'merge.moveUp {"name":"Appendix A.pdf"}' }));
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Appendix A.pdf');
    expect(screen.getByText('merge.moved {"name":"Appendix A.pdf","position":1,"total":3}')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'merge.moveUp {"name":"Appendix A.pdf"}' })).toBeDisabled();
  });

  it('needs at least two files', () => {
    renderDialog(makeFiles().slice(0, 1));
    expect(mergeButton()).toBeDisabled();
    expect(screen.getByText('merge.needTwo')).toBeInTheDocument();
  });

  it('sends the plan in order with page ranges, then reports the new file', async () => {
    const merge = vi.fn().mockResolvedValue({ _id: 'new', fileName: 'Merged.pdf' });
    mergeImpl = merge;
    const { onMerged } = renderDialog(makeFiles().slice(0, 2));
    await act(async () => {
      fireEvent.click(mergeButton());
    });
    expect(merge).toHaveBeenCalledWith(
      {
        name: 'merge.defaultName {"name":"Contract"}',
        parts: [
          { source: 'file', fileId: 'f1', pages: undefined },
          { source: 'file', fileId: 'f2', pages: undefined },
        ],
      },
      [],
      expect.any(AbortSignal),
    );
    expect(onMerged).toHaveBeenCalledWith({ _id: 'new', fileName: 'Merged.pdf' }, 2);
  });

  it('shows the server’s error under the file it names', async () => {
    mergeImpl = () =>
      Promise.reject(new ApiError('Invalid page range', 400, { message: 'Invalid page range', part: 1, pageCount: 8 }));
    renderDialog(makeFiles().slice(0, 2));
    await act(async () => {
      fireEvent.click(mergeButton());
    });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('merge.errors.range {"count":8}'));
    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent('merge.errors.range');
    expect(mergeButton()).toBeDisabled();
  });

  it('shows a network failure in an alert and lets the user try again', async () => {
    mergeImpl = () => Promise.reject(new TypeError('Failed to fetch'));
    renderDialog(makeFiles().slice(0, 2));
    await act(async () => {
      fireEvent.click(mergeButton());
    });
    expect(screen.getByText('merge.errors.network')).toBeInTheDocument();
    expect(mergeButton()).toBeEnabled();
  });
});
