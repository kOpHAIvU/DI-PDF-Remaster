import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '~/services/apiClient';
import { ACCESS_TOKEN_LIMIT_ERROR } from '~/services/constants';
import { AccessToken, AccessTokenList, CreatedAccessToken } from '~/services/types';

import { AccessTokensDialog } from '.';

// Radix's portal and scroll lock load their own copy of React under vitest; the frame is replaced by a stand-in that
// keeps the closing handlers, so the closing rules can still be tested.
vi.mock('@vulh/dsys', async (importOriginal) => {
  const dsys = await importOriginal<typeof import('@vulh/dsys')>();
  const Pass = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Root = ({
    children,
    open = true,
    onOpenChange,
  }: {
    children?: ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
  }) =>
    open ? (
      <div>
        <button type="button" onClick={() => onOpenChange?.(false)}>
          dismiss-root
        </button>
        {children}
      </div>
    ) : null;
  const Content = ({
    children,
    showCloseButton = true,
    onEscapeKeyDown,
  }: {
    children?: ReactNode;
    showCloseButton?: boolean;
    onEscapeKeyDown?: (event: Event) => void;
  }) => (
    <div role="dialog">
      <button type="button" onClick={() => onEscapeKeyDown?.(new KeyboardEvent('keydown', { key: 'Escape' }))}>
        press-escape
      </button>
      {showCloseButton && <span>close-x</span>}
      {children}
    </div>
  );
  return {
    ...dsys,
    Dialog: Root,
    DialogContent: Content,
    DialogHeader: Pass,
    DialogTitle: Pass,
    DialogDescription: Pass,
    DialogFooter: Pass,
    AlertDialog: ({ children, open }: { children?: ReactNode; open?: boolean }) =>
      open ? <div role="alertdialog">{children}</div> : null,
    AlertDialogContent: Pass,
    AlertDialogHeader: Pass,
    AlertDialogTitle: Pass,
    AlertDialogDescription: Pass,
    AlertDialogFooter: Pass,
    AlertDialogCancel: ({ children }: { children?: ReactNode }) => <button type="button">{children}</button>,
    AlertDialogAction: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
      <button type="button" onClick={onClick}>
        confirm-{children}
      </button>
    ),
  };
});

vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
    i18n: { language: 'en' },
  }),
}));

// Plain functions, not spies, for the failing cases: vitest fails a test whose spy recorded a rejection.
let listImpl: () => Promise<AccessTokenList>;
let createImpl: (name: string, days: number) => Promise<CreatedAccessToken>;
let revokedIds: string[] = [];
vi.mock('~/services/accessTokenService', () => ({
  accessTokenService: {
    list: () => listImpl(),
    create: (name: string, days: number) => createImpl(name, days),
    revoke: (id: string) => {
      revokedIds.push(id);
      return Promise.resolve();
    },
  },
}));

const inDays = (count: number) => count * 86_400_000;
const token = (id: string, name: string, expiresInDays: number): AccessToken => ({
  id,
  name,
  lastFour: 'ab12',
  scope: 'read',
  createdAt: new Date(Date.now() - inDays(1)).toISOString(),
  expiresAt: new Date(Date.now() + inDays(expiresInDays)).toISOString(),
  lastUsedAt: null,
});

const createdToken = (): CreatedAccessToken => ({ ...token('new', 'Laptop', 90), token: 'dipdf_pat_secret' });

const renderDialog = () => {
  const onClose = vi.fn();
  render(<AccessTokensDialog open onClose={onClose} />);
  return { onClose };
};

describe('AccessTokensDialog', () => {
  beforeEach(() => {
    revokedIds = [];
    listImpl = () => Promise.resolve({ items: [], limit: 10 });
    createImpl = () => Promise.resolve(createdToken());
  });

  it('explains tokens when there are none', async () => {
    renderDialog();
    expect(await screen.findByText('accessTokens.emptyTitle')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'accessTokens.create' })).toBeEnabled();
  });

  it('lists tokens with their badges and counts only the active ones', async () => {
    listImpl = () =>
      Promise.resolve({ items: [token('a', 'Desktop', 60), token('b', 'Old', -2), token('c', 'Soon', 3)], limit: 10 });
    renderDialog();

    expect(await screen.findByText('Desktop')).toBeInTheDocument();
    expect(screen.getByText('accessTokens.expired')).toBeInTheDocument();
    expect(screen.getByText('accessTokens.expiresInDays {"count":3}')).toBeInTheDocument();
    expect(screen.getByText('accessTokens.activeCount {"count":2,"limit":10}')).toBeInTheDocument();
  });

  it('asks before revoking, but removes an expired token at once', async () => {
    listImpl = () => Promise.resolve({ items: [token('a', 'Desktop', 60), token('b', 'Old', -2)], limit: 10 });
    renderDialog();

    fireEvent.click(await screen.findByRole('button', { name: 'accessTokens.removeLabel {"name":"Old"}' }));
    await waitFor(() => expect(revokedIds).toEqual(['b']));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Old')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'accessTokens.revokeLabel {"name":"Desktop"}' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(revokedIds).toEqual(['b']);
    fireEvent.click(screen.getByRole('button', { name: 'confirm-accessTokens.revoke' }));
    await waitFor(() => expect(revokedIds).toEqual(['b', 'a']));
    await waitFor(() => expect(screen.queryByText('Desktop')).not.toBeInTheDocument());
  });

  it('disables Create token at 10 active tokens', async () => {
    listImpl = () =>
      Promise.resolve({ items: Array.from({ length: 10 }, (_, i) => token(`t${i}`, `T${i}`, 30)), limit: 10 });
    renderDialog();
    expect(await screen.findByText('accessTokens.limitReached {"limit":10}')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'accessTokens.create' })).toBeDisabled();
  });

  it('offers Try again when the list fails', async () => {
    listImpl = () => Promise.reject(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderDialog();
    const retry = await screen.findByRole('button', { name: 'accessTokens.tryAgain' });
    listImpl = () => Promise.resolve({ items: [], limit: 10 });
    fireEvent.click(retry);
    expect(await screen.findByText('accessTokens.emptyTitle')).toBeInTheDocument();
  });

  it('keeps what was typed when creating fails', async () => {
    createImpl = () => Promise.reject(new ApiError(ACCESS_TOKEN_LIMIT_ERROR, 400));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderDialog();
    fireEvent.click(await screen.findByRole('button', { name: 'accessTokens.create' }));

    const name = screen.getByLabelText('accessTokens.name');
    fireEvent.submit(name.closest('form')!);
    expect(screen.getByText('validation.required')).toBeInTheDocument();

    fireEvent.change(name, { target: { value: 'Laptop' } });
    await act(async () => {
      fireEvent.submit(name.closest('form')!);
    });
    expect(await screen.findByText('accessTokens.limitReached {"limit":10}')).toBeInTheDocument();
    expect(screen.getByLabelText('accessTokens.name')).toHaveValue('Laptop');
  });

  it('shows the token once, only Done leaves, and the secret is gone afterwards', async () => {
    let sent: [string, number] | null = null;
    createImpl = (name, days) => {
      sent = [name, days];
      return Promise.resolve(createdToken());
    };
    const { onClose } = renderDialog();
    fireEvent.click(await screen.findByRole('button', { name: 'accessTokens.create' }));
    fireEvent.change(screen.getByLabelText('accessTokens.name'), { target: { value: '  Laptop ' } });
    fireEvent.change(screen.getByLabelText('accessTokens.expiry'), { target: { value: '365' } });
    await act(async () => {
      fireEvent.submit(screen.getByLabelText('accessTokens.name').closest('form')!);
    });

    expect(sent).toEqual(['Laptop', 365]);
    expect(await screen.findByDisplayValue('dipdf_pat_secret')).toBeInTheDocument();
    expect((screen.getByLabelText('accessTokens.config') as HTMLTextAreaElement).value).toContain(
      '"DIPDF_TOKEN": "dipdf_pat_secret"',
    );
    expect(screen.queryByText('close-x')).not.toBeInTheDocument();

    // Esc and a click outside (both reach onOpenChange(false) or the Esc handler) don't close it.
    fireEvent.click(screen.getByRole('button', { name: 'press-escape' }));
    fireEvent.click(screen.getByRole('button', { name: 'dismiss-root' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('dipdf_pat_secret')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'accessTokens.done' }));
    expect(await screen.findByText('accessTokens.emptyTitle')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('dipdf_pat_secret')).not.toBeInTheDocument();
  });

  it('closes from the list step', async () => {
    const { onClose } = renderDialog();
    await screen.findByText('accessTokens.emptyTitle');
    fireEvent.click(screen.getByRole('button', { name: 'dismiss-root' }));
    expect(onClose).toHaveBeenCalled();
  });
});
