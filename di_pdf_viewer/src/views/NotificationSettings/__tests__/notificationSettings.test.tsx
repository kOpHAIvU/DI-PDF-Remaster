import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next, { type i18n as I18n } from 'i18next';
import type { ReactNode } from 'react';
import { beforeAll, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

import { notificationService } from '~/services/notificationService';
import type { NotificationPreferences } from '~/services/types';

import { NotificationSettingsView } from '..';
import en from '../../../../public/i18n/translation-en.json';

// Set in beforeAll (top-level constants aren't allowed in view files).
let i18n: I18n;
let push: Mock;
let preferences: NotificationPreferences;

vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: i18n.t.bind(i18n), i18n }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: (href: string) => push(href) }) }));
vi.mock('~/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { gmail: 'vu@test.co' } }) }));
// The real AlertDialog loads react-remove-scroll from dsys/node_modules, a second React that jsdom can't render.
vi.mock('@vulh/dsys', async (importOriginal) => {
  const dsys = await importOriginal<typeof import('@vulh/dsys')>();
  const Pass = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Action = ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  );
  return {
    ...dsys,
    AlertDialog: ({ open, children }: { open?: boolean; children?: ReactNode }) =>
      open ? <div>{children}</div> : null,
    AlertDialogContent: Pass,
    AlertDialogHeader: Pass,
    AlertDialogFooter: Pass,
    AlertDialogTitle: Pass,
    AlertDialogDescription: Pass,
    AlertDialogAction: Action,
    AlertDialogCancel: Action,
  };
});
vi.mock('~/services/notificationService', () => ({
  notificationService: { preferences: vi.fn(), updatePreferences: vi.fn() },
}));

describe('NotificationSettingsView', () => {
  beforeAll(async () => {
    push = vi.fn();
    const on = { inApp: true, email: true };
    preferences = {
      channels: {
        'file.shared': on,
        'file.access_changed': on,
        'file.access_removed': on,
        'annotation.mention': on,
        'annotation.activity': { inApp: true, email: false },
        'file.first_open': { inApp: true, email: false },
        'trash.expiring': on,
        'security.sign_in': on,
        'security.password_changed': on,
      },
      locked: ['security.sign_in', 'security.password_changed'],
      emailFrequency: 'instant',
      summaryHour: 8,
      timeZone: 'UTC',
      skipEmailWhenOpen: true,
      mutedFiles: [],
      language: 'en',
    };
    // Radix Switch, Checkbox and RadioGroup measure themselves; jsdom has no ResizeObserver.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    i18n = i18next.createInstance();
    await i18n.init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false } });
  });

  beforeEach(() => {
    push.mockReset();
    vi.mocked(notificationService.preferences).mockResolvedValue(preferences);
    vi.mocked(notificationService.updatePreferences).mockImplementation(async (update) => ({
      ...preferences,
      ...update,
    }));
  });

  it('locks the security switches on', async () => {
    render(<NotificationSettingsView />);
    const security = await screen.findByRole('switch', { name: 'Email: New sign-in to my account' });
    expect(security).toBeDisabled();
    expect(security).toHaveAttribute('data-state', 'checked');
  });

  it('saves only after Save changes, with what was changed', async () => {
    render(<NotificationSettingsView />);
    const save = await screen.findByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();

    fireEvent.click(screen.getByRole('switch', { name: 'Email: Someone shares a file with me' }));
    fireEvent.click(screen.getByRole('radio', { name: /Daily summary/ }));
    expect(screen.getByLabelText('Send the summary at')).toBeInTheDocument();
    fireEvent.click(save);

    await waitFor(() => expect(notificationService.updatePreferences).toHaveBeenCalled());
    const update = vi.mocked(notificationService.updatePreferences).mock.calls[0][0];
    expect(update.channels?.['file.shared']).toEqual({ inApp: true, email: false });
    expect(update.emailFrequency).toBe('daily');
  });

  it('asks before leaving with unsaved changes', async () => {
    render(<NotificationSettingsView />);
    fireEvent.click(await screen.findByRole('switch', { name: 'In app: Someone mentions me in a note' }));
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(await screen.findByText('Leave without saving?')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(push).toHaveBeenCalledWith('/notifications');
  });
});
