import { MAX_FOLDER_DEPTH } from '~/constants/organize';
import { FolderNode, FolderRef } from '~/services/types';

/** Why a folder can't take the items being moved; `null` when it can. */
export type MoveBlock = 'current' | 'self' | 'tooDeep' | null;

export interface FolderIndex {
  byId: Map<string, FolderNode>;
  /** `null` key: the root's folders. Sorted by name. */
  children: Map<string | null, FolderNode[]>;
}

export function indexFolders(folders: FolderNode[]): FolderIndex {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const children = new Map<string | null, FolderNode[]>();
  for (const folder of folders) {
    // A parent that isn't in the list (in Trash) puts the folder at the root of the tree.
    const parent = folder.parentId && byId.has(folder.parentId) ? folder.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), folder]);
  }
  children.forEach((list) => list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })));
  return { byId, children };
}

/** Root → folder. */
export function folderPath(folderId: string | null, index: FolderIndex): FolderRef[] {
  const path: FolderRef[] = [];
  let current = folderId ? index.byId.get(folderId) : undefined;
  while (current) {
    path.unshift({ id: current.id, name: current.name });
    current = current.parentId ? index.byId.get(current.parentId) : undefined;
  }
  return path;
}

/** 1 at the root. 0 for the root itself. */
export const folderDepth = (folderId: string | null, index: FolderIndex) => folderPath(folderId, index).length;

export function descendantIds(folderId: string, index: FolderIndex): Set<string> {
  const ids = new Set<string>();
  const stack = [...(index.children.get(folderId) ?? [])];
  while (stack.length) {
    const next = stack.pop() as FolderNode;
    ids.add(next.id);
    stack.push(...(index.children.get(next.id) ?? []));
  }
  return ids;
}

/** Levels below the folder (0 when it has no sub-folders). */
export function subtreeHeight(folderId: string, index: FolderIndex): number {
  const kids = index.children.get(folderId) ?? [];
  return kids.length ? 1 + Math.max(...kids.map((kid) => subtreeHeight(kid.id, index))) : 0;
}

/**
 * Whether `target` (null = root) can take these files and folders. Mirrors the API (`FOLDER_CYCLE`,
 * `FOLDER_TOO_DEEP`); the dialog disables blocked targets and says why.
 */
export function moveBlock(
  target: string | null,
  moving: { folderIds: string[]; currentParent: string | null | undefined },
  index: FolderIndex,
): MoveBlock {
  if (moving.currentParent !== undefined && target === moving.currentParent) return 'current';
  for (const id of moving.folderIds) {
    if (target === id || (target && descendantIds(id, index).has(target))) return 'self';
    if (folderDepth(target, index) + 1 + subtreeHeight(id, index) > MAX_FOLDER_DEPTH) return 'tooDeep';
  }
  return null;
}
