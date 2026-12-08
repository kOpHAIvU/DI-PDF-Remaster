import { RecentFile, RecentItemSource, RecentDocumentItem, RecentSharing, RecentUser } from './recent-document.types';

const toPerson = (user: RecentUser | undefined) => ({
  fullName: user?.fullName ?? '',
  avatar: user?.avatar || null,
});

/**
 * Sharing summary, in this order: public with a link → `link`; public and shared with people → `people`;
 * otherwise `private` (making a file private clears its links and people).
 */
export const toSharing = (file: Pick<RecentFile, 'isPublic' | 'sharedWith' | 'sharedLink'>, people: RecentUser[]) => {
  const peopleCount = file.isPublic ? (file.sharedWith?.length ?? 0) : 0;
  let kind: RecentSharing['kind'] = 'private';
  if (file.isPublic && (file.sharedLink?.length ?? 0) > 0) kind = 'link';
  else if (peopleCount > 0) kind = 'people';
  return { kind, peopleCount, people: peopleCount > 0 ? people.map(toPerson) : [] } satisfies RecentSharing;
};

/**
 * The only way a Recent row is built. Every field is listed by hand, so passwords, emails, codes, storage paths and
 * share-link tokens can never leak through a spread document.
 */
export const toRecentDocumentItem = ({
  file,
  openedAt,
  access,
  owner,
  people,
  thumbnailUrl,
}: RecentItemSource): RecentDocumentItem => ({
  fileId: file._id.toString(),
  fileName: file.fileName ?? '',
  fileSize: Number(file.fileSize) || 0,
  openedAt: openedAt ? openedAt.toISOString() : null,
  access,
  owner: { id: file.ownerId?.toString() ?? '', ...toPerson(owner) },
  sharing: toSharing(file, people),
  thumbnailUrl,
});
