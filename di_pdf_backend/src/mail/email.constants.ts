import { join } from 'path';

/** Injection token of the RabbitMQ client that queues emails. */
export const EMAIL_CLIENT = 'EMAIL_SERVICE';

/** Injection token of the client that parks emails which failed every attempt. */
export const EMAIL_DEAD_LETTER_CLIENT = 'EMAIL_DEAD_LETTER_CLIENT';

/**
 * Durable email queue (docs/notifications-and-email.md, section 8). It has a new name because the old `send_email`
 * queue was declared non-durable, and RabbitMQ refuses to redeclare a queue with other options.
 */
export const EMAIL_QUEUE = 'email_jobs';

/** Emails that failed every attempt, kept for a person to inspect or replay. */
export const EMAIL_DEAD_LETTER_QUEUE = 'email_jobs.dead';

/** Event pattern of each email job. */
export const EMAIL_PATTERN = {
  ACTIVATION: 'send_activation_email',
  RESET_PASSWORD: 'send_reset_password_email',
  NOTIFICATION: 'send_notification_email',
  SUMMARY: 'send_summary_email',
} as const;

export const EMAIL_DEAD_LETTER_PATTERN = 'email.dead';

/** Waits before attempt 2, 3 and 4. After the last attempt fails, the job goes to the dead-letter queue. */
export const EMAIL_RETRY_DELAYS_MS = [2_000, 10_000, 30_000];

/** Emails sent at the same time by one consumer. */
export const EMAIL_PREFETCH = 5;

export const EMAIL_TEMPLATE_DIR = join(process.cwd(), 'src', 'mail', 'templates');
export const EMAIL_PARTIALS_DIR = 'partials';
export const EMAIL_TEXT_SUFFIX = '.txt';

export const EMAIL_LOGO_ATTACHMENT = {
  filename: 'logo.png',
  path: join(process.cwd(), 'src', 'mail', 'assets', 'logo.png'),
  cid: 'logo',
};

/** Initials avatars take one of the dsys chart colours (as hex), chosen from the person's id. */
export const AVATAR_COLORS = ['#7c86ff', '#00bc7d', '#fcbb00', '#ff6467'];

/** Icon tiles of system emails (Trash, security): a coloured circle with a symbol, drawn in the table. */
export const ICON_TILE = {
  trash: { color: '#fcbb00', symbol: '&#128465;' },
  shield: { color: '#7c86ff', symbol: '&#128737;' },
} as const;

/** Header that lets mail apps offer "Unsubscribe" (RFC 2369) and do it in one click (RFC 8058). */
export const LIST_UNSUBSCRIBE_HEADER = 'List-Unsubscribe';
export const LIST_UNSUBSCRIBE_POST_HEADER = 'List-Unsubscribe-Post';
export const LIST_UNSUBSCRIBE_POST_VALUE = 'List-Unsubscribe=One-Click';
