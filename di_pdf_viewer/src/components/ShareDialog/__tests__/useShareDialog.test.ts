import { act, renderHook } from '@testing-library/react';
import { toast } from '@vulh/dsys';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pdfService } from '~/services/pdfService';
import { ACCESS, PdfData } from '~/services/types';

import { useShareDialog } from '../useShareDialog';

vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('~/services/pdfService', () => ({
  pdfService: { addUserPermission: vi.fn(), setPublic: vi.fn() },
}));
vi.mock('@vulh/dsys', () => {
  const fn = Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() });
  return { toast: fn };
});

const addUserPermission = vi.mocked(pdfService.addUserPermission);
const setPublic = vi.mocked(pdfService.setPublic);
const toastMock = vi.mocked(toast);

const file: PdfData = {
  _id: 'f1',
  url: '',
  ownerId: 'owner',
  access: ACCESS.OWNER,
  fileName: 'Report.pdf',
  sharedLink: [],
  sharedWith: [
    { userId: 'a', access: ACCESS.VIEW },
    { userId: 'b', access: ACCESS.EDIT },
  ],
  isPublic: true,
  updatedAt: '',
  hasThumbnail: false,
};

/** The options of the last plain `toast(…)` call (the Undo toast). */
const lastToastOptions = () =>
  toastMock.mock.calls.at(-1)?.[1] as unknown as {
    action: { onClick: () => void };
    onAutoClose: () => void;
    onDismiss: () => void;
  };

describe('useShareDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    addUserPermission.mockResolvedValue({} as never);
  });

  it('removes at once but sends the request only when the Undo toast closes', async () => {
    const onChanged = vi.fn();
    const { result } = renderHook(() => useShareDialog(file, onChanged));

    act(() => result.current.remove('a', 'Ann'));
    expect(result.current.people.map((p) => p.userId)).toEqual(['b']);
    expect(addUserPermission).not.toHaveBeenCalled();

    await act(async () => lastToastOptions().onAutoClose());
    expect(addUserPermission).toHaveBeenCalledWith('f1', 'a', ACCESS.REMOVE);
    expect(onChanged).toHaveBeenCalled();

    // Closing a second time (dismiss after auto-close) sends nothing more.
    await act(async () => lastToastOptions().onDismiss());
    expect(addUserPermission).toHaveBeenCalledTimes(1);
  });

  it('Undo restores the row in place and sends nothing', async () => {
    const { result } = renderHook(() => useShareDialog(file, vi.fn()));

    act(() => result.current.remove('a', 'Ann'));
    act(() => lastToastOptions().action.onClick());
    await act(async () => lastToastOptions().onDismiss());

    expect(result.current.people.map((p) => p.userId)).toEqual(['a', 'b']);
    expect(addUserPermission).not.toHaveBeenCalled();
  });

  it('reverts a role change the server refuses', async () => {
    addUserPermission.mockRejectedValueOnce(new Error('nope'));
    const { result } = renderHook(() => useShareDialog(file, vi.fn()));

    await act(() => result.current.changeRole('a', ACCESS.EDIT, 'Ann'));
    expect(result.current.people.find((p) => p.userId === 'a')?.access).toBe(ACCESS.VIEW);
    expect(toastMock.error).toHaveBeenCalledWith('sharing.toast.changeFailed');
  });

  it('keeps refused invitees and adds the rest', async () => {
    addUserPermission.mockResolvedValueOnce({} as never).mockRejectedValueOnce(new Error('User not found'));
    const { result } = renderHook(() => useShareDialog(file, vi.fn()));
    const users = [
      { _id: 'c', fullName: 'Cam', gmail: 'c@x.io', avatar: '' },
      { _id: 'd', fullName: 'Dee', gmail: 'd@x.io', avatar: '' },
    ];

    let failed: unknown[] = [];
    await act(async () => {
      failed = await result.current.invite(users, ACCESS.EDIT);
    });
    expect(failed).toEqual([users[1]]);
    expect(result.current.people.at(-1)).toEqual({ userId: 'c', access: ACCESS.EDIT });
    expect(toastMock.error).toHaveBeenCalledWith('User not found');
  });

  it('restricting clears people and links', async () => {
    setPublic.mockResolvedValue({ sharedLink: [] });
    const { result } = renderHook(() => useShareDialog(file, vi.fn()));
    await act(() => result.current.restrict());
    expect(result.current.isPublic).toBe(false);
    expect(result.current.people).toEqual([]);
  });
});
