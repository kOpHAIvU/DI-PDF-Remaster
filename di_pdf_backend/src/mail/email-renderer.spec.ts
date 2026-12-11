import { describeDevice } from '@/common/helpers/device';
import { createUnsubscribeToken, readUnsubscribeToken } from '@/common/helpers/unsubscribe-token';

import { avatarColor, EmailRenderer, initialsOf } from './email-renderer';
import { nextEmailStep } from './email-retry';
import {
  AVATAR_COLORS,
  EMAIL_RETRY_DELAYS_MS,
  LIST_UNSUBSCRIBE_HEADER,
  LIST_UNSUBSCRIBE_POST_HEADER,
} from './email.constants';
import { NotificationEmailJob, SummaryEmailJob } from './email.types';
import { buildNotificationEmail, buildSummaryEmail, EmailLinks } from './notification-email';

const links = (api: string | null = null): EmailLinks => ({
  app: 'https://app.test',
  api,
  unsubscribeToken: (userId, type) => `tok-${userId}-${type}`,
});

const job = (overrides: Partial<NotificationEmailJob> = {}): NotificationEmailJob => ({
  to: 'vu@test.co',
  language: 'en',
  recipientId: 'r1',
  recipientName: 'Vu Le',
  unsubscribeType: 'file_shared',
  kind: 'shared',
  actor: { id: 'u1', name: 'Linh Tran', avatarUrl: null },
  others: 0,
  file: { id: 'f1', name: 'Q3 report.pdf' },
  access: 'Edit',
  at: '2026-12-01T09:00:00.000Z',
  ...overrides,
});

describe('EmailRenderer', () => {
  const renderer = new EmailRenderer();
  const render = (email = buildNotificationEmail(job(), links())) => renderer.render(email.template, email.context);

  it('renders the share email inside the shared layout, with the initials avatar', () => {
    const email = buildNotificationEmail(job(), links());
    expect(email.subject).toContain('Linh Tran');
    expect(email.subject).toContain('Q3 report.pdf');
    const { html } = render(email);
    expect(html).toContain('Q3 report.pdf');
    expect(html).toContain('href="https://app.test/file/f1"');
    expect(html).toContain('LT');
    expect(html).toContain('https://app.test/notifications');
    expect(html).toContain('https://app.test/settings/notifications');
  });

  it('uses the photo when the actor has one', () => {
    const { html } = render(
      buildNotificationEmail(
        job({ actor: { id: 'u1', name: 'Linh Tran', avatarUrl: 'https://img.test/a.png' } }),
        links(),
      ),
    );
    expect(html).toContain('src="https://img.test/a.png"');
  });

  it('escapes names in the HTML part', () => {
    const { html } = render(
      buildNotificationEmail(job({ actor: { id: 'u1', name: '<script>x</script>', avatarUrl: null } }), links()),
    );
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('adds a plain-text part without markup', () => {
    const { text } = render();
    expect(text).toContain('Linh Tran');
    expect(text).toContain('https://app.test/file/f1');
    expect(text).not.toMatch(/<[a-z]/i);
  });

  it.each([
    ['accessChanged', { previousAccess: 'View' }],
    ['accessRemoved', { access: undefined, previousAccess: 'Edit' }],
    ['mention', { quote: 'Can you check this, @Vu Le?', page: 3 }],
    ['activity', { count: 4, others: 2 }],
    ['firstOpen', {}],
    [
      'trashExpiring',
      { actor: null, file: null, count: 3, fileNames: ['a.pdf', 'b.pdf'], deleteOn: '2026-12-03T00:00:00Z' },
    ],
    ['signIn', { actor: null, file: null, unsubscribeType: null, device: 'Chrome on Windows', method: 'password' }],
    ['passwordChanged', { actor: null, file: null, unsubscribeType: null }],
  ] as const)('renders the %s email in both languages', (kind, extra) => {
    for (const language of ['en', 'vi'] as const) {
      const email = buildNotificationEmail(job({ kind, language, ...extra } as Partial<NotificationEmailJob>), links());
      expect(email.subject).toBeTruthy();
      const { html, text } = render(email);
      expect(html).toContain(`lang="${language}"`);
      expect(text.length).toBeGreaterThan(20);
    }
  });

  it('writes Vietnamese emails in Vietnamese', () => {
    const email = buildNotificationEmail(job({ language: 'vi' }), links());
    expect(email.subject).not.toEqual(buildNotificationEmail(job(), links()).subject);
  });

  it('adds one-click unsubscribe headers when the API is public, and none to security emails', () => {
    const shared = buildNotificationEmail(job(), links('https://api.test'));
    expect(shared.headers[LIST_UNSUBSCRIBE_HEADER]).toBe(
      '<https://api.test/api/notifications/unsubscribe?token=tok-r1-file_shared>',
    );
    expect(shared.headers[LIST_UNSUBSCRIBE_POST_HEADER]).toBe('List-Unsubscribe=One-Click');
    expect(render(shared).html).toContain('https://app.test/unsubscribe?token&#x3D;tok-r1-file_shared');

    const security = buildNotificationEmail(
      job({ kind: 'signIn', unsubscribeType: null, actor: null, file: null }),
      links('https://api.test'),
    );
    expect(security.headers).toEqual({});
    expect(render(security).html).not.toContain('/unsubscribe');
  });

  it('renders the summary grouped by file, with a summary unsubscribe link', () => {
    const summary: SummaryEmailJob = {
      to: 'vu@test.co',
      language: 'en',
      recipientId: 'r1',
      recipientName: 'Vu Le',
      frequency: 'daily',
      since: '2026-11-30T08:00:00.000Z',
      timeZone: 'Asia/Ho_Chi_Minh',
      files: [
        {
          fileId: 'f1',
          fileName: 'Q3 report.pdf',
          lines: [
            { kind: 'activity', actor: { id: 'u1', name: 'Linh Tran', avatarUrl: null }, count: 3, others: 1 },
            { kind: 'firstOpen', actor: { id: 'u2', name: 'An Pham', avatarUrl: null }, count: 1, others: 0 },
          ],
          more: 2,
        },
      ],
      moreFiles: 0,
    };
    const email = buildSummaryEmail(summary, links());
    const { html, text } = renderer.render(email.template, email.context);
    expect(html).toContain('Q3 report.pdf');
    expect(html).toContain('Linh Tran');
    expect(html).toContain('An Pham');
    expect(html).toContain('tok-r1-summary');
    expect(text).toContain('https://app.test/file/f1');
  });

  it('renders the activation and reset emails with a text part', () => {
    const activation = renderer.render('register', { url: 'https://app.test', name: 'Vu', activationCode: 'c1' });
    expect(activation.text).toContain('https://app.test/auth/activate?codeId=c1');
    const reset = renderer.render('reset-password', { name: 'Vu', minutes: 30, resetUrl: 'https://app.test/reset/t1' });
    expect(reset.html).toContain('https://app.test/reset/t1');
    expect(reset.text).toContain('30 minutes');
  });

  it('throws on a missing field instead of sending a half-empty email', () => {
    expect(() => renderer.render('reset-password', { name: 'Vu', minutes: 30 })).toThrow();
  });
});

describe('unsubscribe tokens', () => {
  it('reads back what it signed, and refuses a changed token or another secret', () => {
    const token = createUnsubscribeToken('u1', 'file_shared', 's3cret');
    expect(readUnsubscribeToken(token, 's3cret')).toEqual({ userId: 'u1', type: 'file_shared' });
    expect(readUnsubscribeToken(token, 'other')).toBeNull();
    expect(readUnsubscribeToken(`${token}x`, 's3cret')).toBeNull();
    expect(readUnsubscribeToken('garbage', 's3cret')).toBeNull();
  });
});

describe('describeDevice', () => {
  it('names the browser and system', () => {
    expect(
      describeDevice(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      ),
    ).toBe('Chrome on Windows');
    expect(describeDevice(undefined)).toBeTruthy();
  });
});

describe('email avatars', () => {
  it('takes up to two initials', () => {
    expect(initialsOf('Linh Tran Thi')).toBe('LT');
    expect(initialsOf('linh')).toBe('L');
    expect(initialsOf('  ')).toBe('?');
  });

  it('gives the same person the same chart colour', () => {
    expect(avatarColor('abc')).toBe(avatarColor('abc'));
    expect(AVATAR_COLORS).toContain(avatarColor('anything'));
  });
});

describe('nextEmailStep', () => {
  it('retries with growing pauses, then gives up', () => {
    expect(nextEmailStep(undefined)).toEqual({ kind: 'retry', delayMs: EMAIL_RETRY_DELAYS_MS[0], attempt: 2 });
    expect(nextEmailStep(2)).toEqual({ kind: 'retry', delayMs: EMAIL_RETRY_DELAYS_MS[1], attempt: 3 });
    expect(nextEmailStep(3)).toEqual({ kind: 'retry', delayMs: EMAIL_RETRY_DELAYS_MS[2], attempt: 4 });
    expect(nextEmailStep(4)).toEqual({ kind: 'dead' });
  });
});
