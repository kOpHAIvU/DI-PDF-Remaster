import { Types } from 'mongoose';

import { folderNameKey, nextFreeName, normalizeFolderName, planFolderMove } from './folder-rules';
import { FOLDER_CYCLE, FOLDER_NAME_INVALID, FOLDER_TOO_DEEP } from './library.constants';
import { FolderLike } from './library.types';

const id = () => new Types.ObjectId();
const folder = (ancestors: Types.ObjectId[] = [], _id = id()): FolderLike => ({
  _id,
  name: 'F',
  ownerId: id(),
  parentId: ancestors[ancestors.length - 1] ?? null,
  ancestors,
  trashedAt: null,
});

describe('folder rules', () => {
  it('trims names and refuses empty, too long or "/" names', () => {
    expect(normalizeFolderName('  Invoices   2026 ')).toBe('Invoices 2026');
    expect(() => normalizeFolderName('   ')).toThrow(FOLDER_NAME_INVALID);
    expect(() => normalizeFolderName('a/b')).toThrow(FOLDER_NAME_INVALID);
    expect(() => normalizeFolderName('x'.repeat(101))).toThrow(FOLDER_NAME_INVALID);
  });

  it('suggests "Name (2)" on a case-insensitive clash', () => {
    const taken = new Set(['invoices', 'invoices (2)'].map(folderNameKey));
    expect(nextFreeName('Invoices', taken)).toBe('Invoices (3)');
    expect(nextFreeName('Budget', taken)).toBe('Budget');
  });

  it('refuses moving a folder into itself or one of its descendants', () => {
    const a = folder();
    const b = folder([a._id]);
    expect(() => planFolderMove(a, [b], a)).toThrow(FOLDER_CYCLE);
    expect(() => planFolderMove(a, [b], b)).toThrow(FOLDER_CYCLE);
  });

  it('refuses a move that would nest deeper than 2 levels, counting what is inside', () => {
    const a = folder();
    const b = folder([a._id]);
    const t1 = folder();
    const t2 = folder([t1._id]);
    // a has a level below it: inside any folder it would reach 3.
    expect(() => planFolderMove(a, [b], t1)).toThrow(FOLDER_TOO_DEEP);
    // b alone fits one level down, never two.
    expect(() => planFolderMove(b, [], t1)).not.toThrow();
    expect(() => planFolderMove(b, [], t2)).toThrow(FOLDER_TOO_DEEP);
  });

  it('rewrites ancestors of the folder and everything inside it', () => {
    const a = folder();
    const b = folder([a._id]);
    const c = folder();

    const plan = planFolderMove(c, [], a);
    expect(plan.parentId).toEqual(a._id);
    expect(plan.ancestors).toEqual([a._id]);

    const toRoot = planFolderMove(a, [b], null);
    expect(toRoot.parentId).toBeNull();
    expect(toRoot.ancestors).toEqual([]);
    expect(toRoot.descendants).toEqual([{ _id: b._id, ancestors: [a._id] }]);
  });
});
