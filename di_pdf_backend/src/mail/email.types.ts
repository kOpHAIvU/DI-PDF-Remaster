import { EMAIL_PATTERN } from './email.constants';

export type EmailPattern = (typeof EMAIL_PATTERN)[keyof typeof EMAIL_PATTERN];

/** Every job carries its attempt number (1 when first queued; missing on jobs queued by older code). */
export interface EmailJobBase {
  attempt?: number;
}

export interface ActivationEmailJob extends EmailJobBase {
  to: string;
  name: string;
  code: string;
}

export interface ResetPasswordEmailJob extends EmailJobBase {
  to: string;
  name: string;
  token: string;
  minutes: number;
}

/** Only what the template shows: never a user document (it holds the password hash and reset fields). */
export interface EmailPerson {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/** What each notification email says; the consumer words it in `language`. */
export type NotificationEmailKind =
  | 'shared'
  | 'accessChanged'
  | 'accessRemoved'
  | 'mention'
  | 'activity'
  | 'firstOpen'
  | 'trashExpiring'
  | 'signIn'
  | 'passwordChanged';

export type EmailLanguage = 'en' | 'vi';

/** A line of a summary email: who did what to the file. */
export interface SummaryLine {
  kind: 'activity' | 'firstOpen';
  actor: EmailPerson | null;
  /** Annotations added (activity). */
  count: number;
  /** Others grouped with `actor`. */
  others: number;
}

export interface SummaryFile {
  fileId: string;
  fileName: string;
  lines: SummaryLine[];
  /** Lines left out. */
  more: number;
}

/**
 * One notification email (or a summary). Facts only, never sentences or user documents: names, ids, the file name and
 * what changed. `unsubscribeType` is `null` for security emails, which can't be turned off.
 */
export interface NotificationEmailJob extends EmailJobBase {
  to: string;
  language: EmailLanguage;
  recipientId: string;
  recipientName: string;
  unsubscribeType: string | null;
  kind: NotificationEmailKind;
  actor?: EmailPerson | null;
  /** Others grouped with `actor` (activity). */
  others?: number;
  file?: { id: string; name: string } | null;
  access?: string;
  previousAccess?: string;
  quote?: string;
  page?: number;
  count?: number;
  /** Trash expiring: when, and some of the file names. */
  deleteOn?: string;
  fileNames?: string[];
  /** Security sign-in. */
  device?: string;
  method?: string;
  at?: string;
}

export interface SummaryEmailJob extends EmailJobBase {
  to: string;
  language: EmailLanguage;
  recipientId: string;
  recipientName: string;
  frequency: 'daily' | 'weekly';
  since: string;
  timeZone: string;
  files: SummaryFile[];
  /** Files left out. */
  moreFiles: number;
}

/** The job each pattern carries. */
export interface EmailJobs {
  [EMAIL_PATTERN.ACTIVATION]: ActivationEmailJob;
  [EMAIL_PATTERN.RESET_PASSWORD]: ResetPasswordEmailJob;
  [EMAIL_PATTERN.NOTIFICATION]: NotificationEmailJob;
  [EMAIL_PATTERN.SUMMARY]: SummaryEmailJob;
}

export interface DeadLetterEmail {
  pattern: EmailPattern;
  job: EmailJobBase;
  error: string;
  failedAt: string;
}

/** What a template draws for an avatar: the photo, or initials on a colour. */
export interface EmailAvatar {
  url: string | null;
  initials: string;
  color: string;
}

export interface RenderedEmail {
  html: string;
  text: string;
}

export interface EmailAttachment {
  filename: string;
  path: string;
  cid: string;
}
