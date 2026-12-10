import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';

import {
  FOLDER_CYCLE,
  FOLDER_NAME_INVALID,
  FOLDER_NAME_MAX,
  FOLDER_TOO_DEEP,
  MAX_FOLDER_DEPTH,
} from './library.constants';
import { FolderLike } from './library.types';

/** Trimmed name, or `FOLDER_NAME_INVALID` when it is empty, too long or has a "/". */
export function normalizeFolderName(name: unknown) {
  const trimmed = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!trimmed || trimmed.length > FOLDER_NAME_MAX || trimmed.includes('/')) {
    throw new BadRequestException(FOLDER_NAME_INVALID);
  }
  return trimmed;
}

export const folderNameKey = (name: string) => name.toLocaleLowerCase();

/** Depth of a folder: 1 at the root. */
export const folderDepth = (folder: Pick<FolderLike, 'ancestors'>) => folder.ancestors.length + 1;

/** "Invoices", "Invoices (2)", "Invoices (3)", … : the first name not in `taken` (lower-cased keys). */
export function nextFreeName(name: string, taken: Set<string>) {
  if (!taken.has(folderNameKey(name))) return name;
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = `${name.slice(0, FOLDER_NAME_MAX - suffix.length)}${suffix}`;
    if (!taken.has(folderNameKey(candidate))) return candidate;
  }
}

/**
 * New `ancestors` of a folder moved under `target` (null = root) and of everything inside it, or a `FOLDER_CYCLE` /
 * `FOLDER_TOO_DEEP` error. `descendants` are every folder whose `ancestors` contain `folder`.
 */
export function planFolderMove(
  folder: FolderLike,
  descendants: Pick<FolderLike, '_id' | 'ancestors'>[],
  target: Pick<FolderLike, '_id' | 'ancestors'> | null,
) {
  const folderId = folder._id.toString();
  if (target && (target._id.toString() === folderId || target.ancestors.some((id) => id.toString() === folderId))) {
    throw new BadRequestException(FOLDER_CYCLE);
  }

  const newAncestors = target ? [...target.ancestors, target._id] : [];
  const oldDepth = folder.ancestors.length;
  const subtreeHeight = Math.max(0, ...descendants.map((child) => child.ancestors.length - oldDepth));
  if (newAncestors.length + 1 + subtreeHeight > MAX_FOLDER_DEPTH) throw new BadRequestException(FOLDER_TOO_DEEP);

  return {
    parentId: target ? target._id : null,
    ancestors: newAncestors,
    descendants: descendants.map((child) => ({
      _id: child._id,
      // Root → folder is replaced; the part below the folder stays.
      ancestors: [...newAncestors, folder._id, ...child.ancestors.slice(oldDepth + 1)] as Types.ObjectId[],
    })),
  };
}
