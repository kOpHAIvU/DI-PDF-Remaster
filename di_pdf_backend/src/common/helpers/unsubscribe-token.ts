import { createHmac, timingSafeEqual } from 'crypto';

/**
 * One-click unsubscribe links (docs/notifications-and-email.md, R12): `<base64url(userId:type)>.<hmac>`, signed with
 * the server secret so a link can't be changed to unsubscribe someone else or from another type. `type` is a
 * notification type, `summary` (the daily or weekly summary) or `all`.
 */
const sign = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest('base64url');

export function createUnsubscribeToken(userId: string, type: string, secret: string) {
  const body = Buffer.from(`${userId}:${type}`).toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

export function readUnsubscribeToken(token: string, secret: string): { userId: string; type: string } | null {
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [userId, type, ...rest] = Buffer.from(body, 'base64url').toString().split(':');
  if (!userId || !type || rest.length) return null;
  return { userId, type };
}

/** `UNSUBSCRIBE_SECRET`, or the JWT secret when it isn't set. */
export const unsubscribeSecret = (config: { get: <T>(key: string) => T | undefined }) =>
  config.get<string>('UNSUBSCRIBE_SECRET') || config.get<string>('JWT_SECRET') || '';
