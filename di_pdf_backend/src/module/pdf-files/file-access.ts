import { Types } from 'mongoose';

import { FileRole } from './file-access.types';
import { AccessLevel, PdfFile } from './schemas/pdf-file.schema';

/**
 * Single source of truth for "what may this caller do with this file".
 * Used by the pdf-files, annotations and user services and by the collaboration gateway.
 *
 * Rules:
 * - The owner is always `Owner`.
 * - Everyone else needs the file to be public (making it private clears all sharing).
 * - A signed-in user gets the higher of their stored role and the link's role: a link never downgrades.
 * - A signed-out visitor with a valid link is a read-only `Guest`.
 */

export const OWNER_ACCESS = 'Owner';
export type FileAccess = typeof OWNER_ACCESS | AccessLevel.EDIT | AccessLevel.VIEW | AccessLevel.GUEST;

/** Roles that can be stored on a user or a link. */
export const GRANTABLE_ACCESS = [AccessLevel.EDIT, AccessLevel.VIEW] as const;
export type GrantableAccess = (typeof GRANTABLE_ACCESS)[number];

type Id = Types.ObjectId | string | null | undefined;
type FileLike = Pick<PdfFile, 'ownerId' | 'isPublic' | 'sharedWith' | 'sharedLink'>;

const RANK: Record<GrantableAccess, number> = { [AccessLevel.VIEW]: 1, [AccessLevel.EDIT]: 2 };

/** ObjectId-safe equality: `ObjectId === string` is always false, which broke every owner check. */
export const sameId = (a: Id, b: Id) => a != null && b != null && a.toString() === b.toString();

export const isFileOwner = (file: FileLike, userId: Id) => sameId(file.ownerId, userId);

export const isGrantable = (access: unknown): access is GrantableAccess =>
  GRANTABLE_ACCESS.includes(access as GrantableAccess);

export const canEditFile = (access: FileAccess | undefined) => access === OWNER_ACCESS || access === AccessLevel.EDIT;

/** Whether a resolved access level satisfies the role a route requires (owner > edit > read). */
export const meetsFileRole = (access: FileAccess | undefined, role: FileRole) => {
  if (role === FileRole.OWNER) return access === OWNER_ACCESS;
  if (role === FileRole.EDIT) return canEditFile(access);
  return access !== undefined;
};

const higherAccess = (a: GrantableAccess | undefined, b: GrantableAccess | undefined) => {
  if (!a) return b;
  if (!b) return a;
  return RANK[a] >= RANK[b] ? a : b;
};

export interface ResolvedAccess {
  access: FileAccess | undefined;
  /** Role stored in `sharedWith` for this user, if any. */
  storedAccess: GrantableAccess | undefined;
  /** The matching share link, if a valid token was given. */
  link: { token: string; access: GrantableAccess } | undefined;
  /** A token was given but it doesn't match any link. */
  invalidToken: boolean;
}

export function resolveFileAccess(file: FileLike, userId: Id, sharedToken?: string | null): ResolvedAccess {
  const none: ResolvedAccess = { access: undefined, storedAccess: undefined, link: undefined, invalidToken: false };

  if (isFileOwner(file, userId)) return { ...none, access: OWNER_ACCESS };
  if (!file.isPublic) return none;

  const stored = userId ? file.sharedWith.find((entry) => sameId(entry.userId, userId))?.access : undefined;
  const storedAccess = isGrantable(stored) ? stored : undefined;

  const matched = sharedToken ? file.sharedLink.find((entry) => entry.token === sharedToken) : undefined;
  const link = matched && isGrantable(matched.access) ? { token: matched.token, access: matched.access } : undefined;
  const invalidToken = !!sharedToken && !link;

  if (!userId) return { access: link ? AccessLevel.GUEST : undefined, storedAccess, link, invalidToken };

  return { access: higherAccess(storedAccess, link?.access), storedAccess, link, invalidToken };
}
