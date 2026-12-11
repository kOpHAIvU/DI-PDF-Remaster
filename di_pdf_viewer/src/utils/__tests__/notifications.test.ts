import { describe, expect, it } from 'vitest';

import type { AppNotification } from '~/services/types';
import { groupNotifications, initialsOf, matchesNotificationFilter, notificationHref } from '~/utils/notifications';

const make = (overrides: Partial<AppNotification> = {}): AppNotification => ({
  id: Math.random().toString(36).slice(2),
  type: 'file.shared',
  actors: [{ id: 'u1', name: 'Linh Tran', avatar: null }],
  file: { id: 'f1', name: 'Q3.pdf' },
  payload: { access: 'Edit' },
  read: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe('matchesNotificationFilter', () => {
  it('checks the tab, the read state and the file', () => {
    expect(matchesNotificationFilter(make(), 'sharing')).toBe(true);
    expect(matchesNotificationFilter(make(), 'mentions')).toBe(false);
    expect(matchesNotificationFilter(make({ read: true }), 'unread')).toBe(false);
    expect(matchesNotificationFilter(make(), 'all', 'f2')).toBe(false);
    expect(matchesNotificationFilter(make(), 'all', 'f1')).toBe(true);
  });
});

describe('notificationHref', () => {
  it('opens the file, a mention on its page, Trash, or the dashboard', () => {
    expect(notificationHref(make())).toBe('/file/f1');
    expect(notificationHref(make({ type: 'file.access_removed' }))).toBe('/file/f1');
    expect(notificationHref(make({ type: 'annotation.mention', payload: { page: 3 } }))).toBe('/file/f1?page=3');
    expect(notificationHref(make({ type: 'trash.expiring', file: null }))).toBe('/trash');
    expect(notificationHref(make({ type: 'security.sign_in', file: null }))).toBe('/?account=password');
  });
});

describe('groupNotifications', () => {
  // A Thursday, so Monday to Wednesday are "earlier this week".
  const now = new Date(2026, 11, 10, 15, 0);
  const at = (day: number, hour = 10) => make({ createdAt: new Date(2026, 11, day, hour).toISOString() });

  it('splits the page into Today, Yesterday, Earlier this week and one group per date', () => {
    const items = [at(10), at(10, 9), at(9), at(8), at(7), at(2), at(2, 8), at(1)];
    const groups = groupNotifications(items, true, now);
    expect(groups.map((group) => [group.key, group.items.length])).toEqual([
      ['today', 2],
      ['yesterday', 1],
      ['thisWeek', 2],
      ['date', 2],
      ['date', 1],
    ]);
  });

  it('uses only Today and Earlier in the dropdown', () => {
    const groups = groupNotifications([at(10), at(9), at(1)], false, now);
    expect(groups.map((group) => [group.key, group.items.length])).toEqual([
      ['today', 1],
      ['earlier', 2],
    ]);
  });
});

describe('initialsOf', () => {
  it('takes up to two initials', () => {
    expect(initialsOf('linh tran thi')).toBe('LT');
    expect(initialsOf('')).toBe('');
  });
});
