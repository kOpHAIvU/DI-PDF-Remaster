import { EmailLanguage, NotificationEmailJob, NotificationEmailKind } from '@/mail/email.types';

import { LOCKED_TYPES } from './notifications.constants';
import { NotificationActorView } from './notifications.types';
import { Notification, NotificationType } from './schemas/notification.schema';

const KIND: Record<NotificationType, NotificationEmailKind> = {
  [NotificationType.FILE_SHARED]: 'shared',
  [NotificationType.FILE_ACCESS_CHANGED]: 'accessChanged',
  [NotificationType.FILE_ACCESS_REMOVED]: 'accessRemoved',
  [NotificationType.ANNOTATION_MENTION]: 'mention',
  [NotificationType.ANNOTATION_ACTIVITY]: 'activity',
  [NotificationType.FILE_FIRST_OPEN]: 'firstOpen',
  [NotificationType.TRASH_EXPIRING]: 'trashExpiring',
  [NotificationType.SECURITY_SIGN_IN]: 'signIn',
  [NotificationType.SECURITY_PASSWORD_CHANGED]: 'passwordChanged',
};

/**
 * The email job of one notification: only what the template shows (names, the file name, what changed), never a user
 * document. Security emails carry no unsubscribe type: they can't be turned off.
 */
export function toEmailJob(
  row: Pick<Notification, 'recipient' | 'type' | 'actors' | 'fileId' | 'payload' | 'createdAt'>,
  recipient: { gmail: string; fullName?: string },
  language: EmailLanguage,
  actors: Map<string, NotificationActorView>,
): NotificationEmailJob {
  const first = row.actors[0] ? actors.get(row.actors[0].toString()) : undefined;
  const { payload } = row;
  return {
    to: recipient.gmail,
    language,
    recipientId: row.recipient.toString(),
    recipientName: recipient.fullName || recipient.gmail,
    unsubscribeType: LOCKED_TYPES.has(row.type) ? null : row.type,
    kind: KIND[row.type],
    actor: first ? { id: first.id, name: first.name ?? '', avatarUrl: first.avatar } : null,
    others: Math.max(0, row.actors.length - 1),
    file: row.fileId ? { id: row.fileId.toString(), name: payload.fileName ?? '' } : null,
    access: payload.access,
    previousAccess: payload.previousAccess,
    quote: payload.quote,
    page: payload.page,
    count: payload.count,
    deleteOn: payload.deleteOn,
    fileNames: payload.fileNames,
    device: payload.device,
    method: payload.method,
    at: (row.createdAt ?? new Date()).toISOString(),
  };
}
