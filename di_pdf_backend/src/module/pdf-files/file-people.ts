import { Model, Types } from 'mongoose';

import { PdfFile } from './schemas/pdf-file.schema';
import { FilePerson } from '../notifications/notifications.types';
import { User } from '../user/schemas/user.schema';

/** The owner and everyone the file is shared with, with names and avatars (for the mention picker and check). */
export async function filePeople(
  file: Pick<PdfFile, 'ownerId' | 'sharedWith'>,
  userModel: Model<User>,
): Promise<FilePerson[]> {
  const ids = [file.ownerId, ...file.sharedWith.map((entry) => entry.userId)].filter(
    (id): id is Types.ObjectId => !!id,
  );
  const users = await userModel
    .find({ _id: { $in: ids } })
    .select('fullName avatar')
    .lean<{ _id: Types.ObjectId; fullName?: string; avatar?: string }[]>();
  return users
    .filter((user) => user.fullName?.trim())
    .map((user) => ({ id: user._id.toString(), fullName: user.fullName!, avatar: user.avatar || null }));
}
