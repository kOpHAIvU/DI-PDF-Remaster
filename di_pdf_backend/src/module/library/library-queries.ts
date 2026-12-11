import { FilterQuery, Types } from 'mongoose';

import { GRANTABLE_ACCESS } from '../pdf-files/file-access';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

/** "Shared with me": other people's files shared with the caller by name. Used by the list and its badge. */
export const sharedWithMeMatch = (userId: string): FilterQuery<PdfFile> => ({
  isPublic: true,
  'sharedWith.userId': new Types.ObjectId(userId),
  ownerId: { $ne: new Types.ObjectId(userId) },
});

/**
 * Files a signed-in caller can open and that aren't in Trash: the database form of `readableRows` (owner, or a
 * public file shared with them by name as View or Edit). Used to count and page lists that hide the rest.
 */
export const readableFileMatch = (userId: string): FilterQuery<PdfFile> => {
  const me = new Types.ObjectId(userId);
  return {
    trashedAt: null,
    $or: [
      { ownerId: me },
      { isPublic: true, sharedWith: { $elemMatch: { userId: me, access: { $in: [...GRANTABLE_ACCESS] } } } },
    ],
  };
};
