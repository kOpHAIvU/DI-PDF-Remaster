import { emailCopy } from './email-copy';
import { emailAvatar } from './email-renderer';
import {
  ICON_TILE,
  LIST_UNSUBSCRIBE_HEADER,
  LIST_UNSUBSCRIBE_POST_HEADER,
  LIST_UNSUBSCRIBE_POST_VALUE,
} from './email.constants';
import { EmailPerson, NotificationEmailJob, SummaryEmailJob } from './email.types';

/** Where links in the emails point. `api` is set only when `API_PUBLIC_URL` is, for one-click unsubscribe. */
export interface EmailLinks {
  app: string;
  api: string | null;
  /** Signs an unsubscribe link for the recipient and a type. */
  unsubscribeToken: (userId: string, type: string) => string;
}

export interface BuiltEmail {
  subject: string;
  template: 'notification' | 'summary';
  context: Record<string, unknown>;
  headers: Record<string, string>;
}

const person = (actor: EmailPerson | null | undefined, fallback: string) =>
  actor ? { ...actor, name: actor.name || fallback } : { id: '', name: fallback, avatarUrl: null };

function footer(
  links: EmailLinks,
  recipientId: string,
  unsubscribeType: string | null,
  reason: string,
  language: string,
) {
  const copy = emailCopy(language);
  const token = unsubscribeType ? links.unsubscribeToken(recipientId, unsubscribeType) : null;
  const unsubscribeUrl = token ? `${links.app}/unsubscribe?token=${encodeURIComponent(token)}` : null;
  const headers: Record<string, string> = {};
  if (token) {
    // One click from the mail app needs a POST endpoint; without a public API URL, the header opens the page.
    if (links.api) {
      headers[LIST_UNSUBSCRIBE_HEADER] =
        `<${links.api}/api/notifications/unsubscribe?token=${encodeURIComponent(token)}>`;
      headers[LIST_UNSUBSCRIBE_POST_HEADER] = LIST_UNSUBSCRIBE_POST_VALUE;
    } else if (unsubscribeUrl) {
      headers[LIST_UNSUBSCRIBE_HEADER] = `<${unsubscribeUrl}>`;
    }
  }
  return {
    context: {
      reason,
      notificationsUrl: `${links.app}/notifications`,
      settingsUrl: `${links.app}/settings/notifications`,
      unsubscribeUrl,
      footerCopy: copy.footer,
      fallback: copy.fallback,
    },
    headers,
  };
}

const formatDate = (iso: string | undefined, locale: string, timeZone?: string, withTime = true) => {
  const date = iso ? new Date(iso) : new Date();
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      ...(withTime ? { timeStyle: 'short' } : {}),
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return date.toISOString();
  }
};

/** Subject and template context of one notification email (design spec, section 9), in the recipient's language. */
export function buildNotificationEmail(job: NotificationEmailJob, links: EmailLinks): BuiltEmail {
  const copy = emailCopy(job.language);
  const actor = person(job.actor, copy.someone);
  const actorText = job.others ? copy.andOthers(actor.name, job.others) : actor.name;
  const fileName = job.file?.name ?? '';
  const fileUrl = job.file ? `${links.app}/file/${job.file.id}` : links.app;
  const access = job.access ? (copy.access[job.access] ?? { verb: job.access, label: job.access }) : null;
  const previous = job.previousAccess ? (copy.access[job.previousAccess]?.label ?? job.previousAccess) : null;

  const base = {
    greeting: copy.hello(job.recipientName),
    avatar: emailAvatar(actor),
    icon: null as (typeof ICON_TILE)[keyof typeof ICON_TILE] | null,
    headline: '',
    quote: null as string | null,
    file: job.file ? { label: copy.document, name: fileName, badge: null as string | null } : null,
    details: [] as { label: string; value: string }[],
    items: [] as string[],
    note: null as string | null,
    button: { label: copy.buttons.open, url: fileUrl } as { label: string; url: string } | null,
  };
  let subject = '';
  let reason = copy.reasons.access;

  switch (job.kind) {
    case 'shared':
      subject = copy.shared.subject(actor.name, fileName);
      base.headline = copy.shared.headline(actor.name, access?.verb ?? '');
      if (base.file) base.file.badge = access?.label ?? null;
      reason = copy.reasons.shared;
      break;
    case 'accessChanged':
      subject = copy.accessChanged.subject(actor.name, fileName);
      base.headline = copy.accessChanged.headline(actor.name);
      base.details = [{ label: copy.accessChanged.label, value: `${previous ?? '–'} → ${access?.label ?? ''}` }];
      break;
    case 'accessRemoved':
      subject = copy.accessRemoved.subject(actor.name, fileName);
      base.headline = copy.accessRemoved.headline(actor.name);
      base.button = null;
      break;
    case 'mention':
      subject = copy.mention.subject(actor.name, fileName);
      base.headline = copy.mention.headline(actor.name);
      base.quote = job.quote ?? null;
      if (base.file && job.page) base.file.badge = copy.page(job.page);
      base.button = {
        label: copy.buttons.openNote,
        url: job.page && job.file ? `${fileUrl}?page=${job.page}` : fileUrl,
      };
      reason = copy.reasons.mention;
      break;
    case 'activity':
      subject = copy.activity.subject(actorText, fileName);
      base.headline = copy.activity.headline(actorText, job.count ?? 1);
      reason = copy.reasons.activity;
      break;
    case 'firstOpen':
      subject = copy.firstOpen.subject(actor.name, fileName);
      base.headline = copy.firstOpen.headline(actor.name);
      reason = copy.reasons.activity;
      break;
    case 'trashExpiring': {
      const date = formatDate(job.deleteOn, copy.locale, undefined, false);
      subject = copy.trashExpiring.subject(job.count ?? 0, date);
      base.headline = subject;
      base.icon = ICON_TILE.trash;
      base.items = job.fileNames ?? [];
      const more = (job.count ?? 0) - base.items.length;
      base.note = more > 0 ? copy.trashExpiring.more(more) : null;
      base.button = { label: copy.buttons.reviewTrash, url: `${links.app}/trash` };
      reason = copy.reasons.trash;
      break;
    }
    case 'signIn':
      subject = copy.signIn.subject;
      base.headline = copy.signIn.headline;
      base.icon = ICON_TILE.shield;
      base.details = [
        { label: copy.signIn.device, value: job.device ?? '' },
        { label: copy.signIn.method, value: copy.signIn.methods[job.method ?? ''] ?? job.method ?? '' },
        { label: copy.signIn.time, value: formatDate(job.at, copy.locale) },
      ];
      base.note = copy.signIn.advice;
      base.button = { label: copy.buttons.changePassword, url: `${links.app}/?account=password` };
      reason = copy.reasons.security;
      break;
    case 'passwordChanged':
      subject = copy.passwordChanged.subject;
      base.headline = copy.passwordChanged.headline;
      base.icon = ICON_TILE.shield;
      base.details = [{ label: copy.signIn.time, value: formatDate(job.at, copy.locale) }];
      base.note = copy.passwordChanged.advice;
      base.button = { label: copy.buttons.resetPassword, url: `${links.app}/auth/forgot-password` };
      reason = copy.reasons.security;
      break;
  }

  const { context, headers } = footer(links, job.recipientId, job.unsubscribeType, reason, job.language);
  return {
    subject,
    template: 'notification',
    context: { title: subject, lang: job.language, ...base, ...context },
    headers,
  };
}

/** The daily or weekly summary: activity grouped by file, up to 10 files then "and n more". */
export function buildSummaryEmail(job: SummaryEmailJob, links: EmailLinks): BuiltEmail {
  const copy = emailCopy(job.language);
  const subject = copy.summary.subject(job.frequency === 'weekly');
  const files = job.files.map((file) => ({
    name: file.fileName,
    url: `${links.app}/file/${file.fileId}`,
    lines: file.lines.map((line) => {
      const actor = person(line.actor, copy.formerUser);
      const name = line.others ? copy.andOthers(actor.name, line.others) : actor.name;
      return {
        avatar: emailAvatar(actor),
        text: line.kind === 'activity' ? copy.summary.activity(name, line.count) : copy.summary.firstOpen(name),
      };
    }),
    more: file.more > 0 ? copy.summary.moreLines(file.more) : null,
  }));
  const { context, headers } = footer(links, job.recipientId, 'summary', copy.reasons.summary, job.language);
  return {
    subject,
    template: 'summary',
    context: {
      title: subject,
      lang: job.language,
      greeting: copy.hello(job.recipientName),
      headline: copy.summary.headline(formatDate(job.since, copy.locale, job.timeZone)),
      files,
      moreFiles: job.moreFiles > 0 ? copy.summary.moreFiles(job.moreFiles) : null,
      button: { label: copy.buttons.viewAll, url: `${links.app}/notifications` },
      ...context,
    },
    headers,
  };
}
