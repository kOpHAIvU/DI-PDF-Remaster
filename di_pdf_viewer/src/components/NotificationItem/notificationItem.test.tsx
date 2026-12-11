import { fireEvent, render, screen } from '@testing-library/react';
import i18next, { type i18n as I18n } from 'i18next';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { AppNotification } from '~/services/types';

import en from '../../../public/i18n/translation-en.json';

import { NotificationItem } from '.';

// Created in beforeAll: the real English strings, so the test reads what people read.
let i18n: I18n;

vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: i18n.t.bind(i18n), i18n }),
}));

const make = (overrides: Partial<AppNotification> = {}): AppNotification => ({
  id: 'n1',
  type: 'file.shared',
  actors: [{ id: 'u1', name: 'Linh Tran', avatar: null }],
  file: { id: 'f1', name: 'Q3 report.pdf' },
  payload: { access: 'Edit', fileName: 'Q3 report.pdf' },
  read: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe('NotificationItem', () => {
  beforeAll(async () => {
    i18n = i18next.createInstance();
    await i18n.init({
      lng: 'en',
      resources: { en: { translation: en } },
      interpolation: { escapeValue: false },
    });
  });

  it('reads actor → action → file, with the names in bold', () => {
    render(<NotificationItem notification={make()} onOpen={vi.fn()} />);
    const button = screen.getByRole('button');
    expect(button).toHaveTextContent('Unread:Linh Tran shared Q3 report.pdf with you (can edit)');
    expect(screen.getByText('Linh Tran').tagName).toBe('STRONG');
  });

  it('keeps markup in a file name as text', () => {
    render(
      <NotificationItem notification={make({ file: { id: 'f1', name: '<b>x</b> & co.pdf' } })} onOpen={vi.fn()} />,
    );
    expect(screen.getByRole('button')).toHaveTextContent('shared <b>x</b> & co.pdf with you');
  });

  it('words access changes and removals, and a deleted actor', () => {
    const { rerender } = render(
      <NotificationItem
        notification={make({ type: 'file.access_changed', payload: { access: 'View', previousAccess: 'Edit' } })}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getByRole('button')).toHaveTextContent('changed your access to can view on Q3 report.pdf');

    rerender(
      <NotificationItem
        notification={make({
          type: 'file.access_removed',
          actors: [{ id: 'u1', name: null, avatar: null }],
          read: true,
        })}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getByRole('button')).toHaveTextContent(/^A former user removed your access to Q3 report.pdf/);
  });

  it('opens the notification on click', () => {
    const onOpen = vi.fn();
    const notification = make();
    render(<NotificationItem notification={notification} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onOpen).toHaveBeenCalledWith(notification);
  });
});
