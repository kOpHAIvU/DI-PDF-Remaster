import { describe, expect, it } from 'vitest';

import { FolderNode } from '~/services/types';

import { folderPath, indexFolders, moveBlock } from '../folderTree';
import { plainHighlight, splitHighlight } from '../highlight';

describe('splitHighlight', () => {
  it('splits marked and plain parts and decodes entities', () => {
    expect(splitHighlight('<mark>Budg</mark>et &amp; plan')).toEqual([
      { text: 'Budg', marked: true },
      { text: 'et & plan', marked: false },
    ]);
  });

  it('keeps other tags as text, never markup', () => {
    expect(splitHighlight('&lt;script&gt;x<mark>y</mark>')).toEqual([
      { text: '<script>x', marked: false },
      { text: 'y', marked: true },
    ]);
  });

  it('treats an unclosed mark as text', () => {
    expect(plainHighlight('a <mark>b')).toBe('a <mark>b');
  });
});

describe('moveBlock', () => {
  // Two levels at most. root ▸ A ▸ B ; root ▸ E ; root ▸ G ▸ H
  const folders: FolderNode[] = [
    { id: 'A', name: 'A', parentId: null, fileCount: 0, color: 'default' },
    { id: 'B', name: 'B', parentId: 'A', fileCount: 0, color: 'default' },
    { id: 'E', name: 'E', parentId: null, fileCount: 0, color: 'default' },
    { id: 'G', name: 'G', parentId: null, fileCount: 0, color: 'default' },
    { id: 'H', name: 'H', parentId: 'G', fileCount: 0, color: 'default' },
  ];
  const index = indexFolders(folders);

  it('builds the path from the root', () => {
    expect(folderPath('B', index).map((folder) => folder.id)).toEqual(['A', 'B']);
  });

  it('blocks the current folder', () => {
    expect(moveBlock('A', { folderIds: [], currentParent: 'A' }, index)).toBe('current');
  });

  it('blocks moving a folder into itself or below it', () => {
    expect(moveBlock('A', { folderIds: ['A'], currentParent: null }, index)).toBe('self');
    expect(moveBlock('B', { folderIds: ['A'], currentParent: null }, index)).toBe('self');
  });

  it('blocks a move past 2 levels', () => {
    // A folder with no sub-folders can go into a top-level folder (level 2), or back to the root.
    expect(moveBlock('A', { folderIds: ['E'], currentParent: null }, index)).toBeNull();
    expect(moveBlock(null, { folderIds: ['B'], currentParent: 'A' }, index)).toBeNull();
    // A sub-folder can't hold folders, and a folder with sub-folders can't go inside another folder.
    expect(moveBlock('B', { folderIds: ['E'], currentParent: null }, index)).toBe('tooDeep');
    expect(moveBlock('E', { folderIds: ['G'], currentParent: null }, index)).toBe('tooDeep');
  });

  it('lets files go anywhere but where they are', () => {
    expect(moveBlock('B', { folderIds: [], currentParent: 'A' }, index)).toBeNull();
  });
});
