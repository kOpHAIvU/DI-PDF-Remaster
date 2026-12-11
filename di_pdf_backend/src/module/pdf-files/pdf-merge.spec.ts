import { INVALID_PAGE_RANGE } from './pdf-files.constants';
import { parsePageRange } from './pdf-merge';

describe('parsePageRange', () => {
  it('keeps every page when empty', () => {
    expect(parsePageRange(undefined, 3)).toEqual([0, 1, 2]);
    expect(parsePageRange('  ', 2)).toEqual([0, 1]);
  });

  it('reads single pages, ranges and an open end', () => {
    expect(parsePageRange('1-3, 5, 8-', 9)).toEqual([0, 1, 2, 4, 7, 8]);
    expect(parsePageRange(' 2 - 2 ', 4)).toEqual([1]);
  });

  it.each([
    ['0', 'page 0'],
    ['9-12', 'past the end'],
    ['3-1', 'backwards'],
    ['1-3, 2', 'a repeat'],
    ['5, 3', 'out of order'],
    ['1,,2', 'an empty part'],
    ['a-b', 'not numbers'],
    ['9-', 'an open end past the last page'],
  ])('refuses %s (%s)', (text) => {
    expect(() => parsePageRange(text, 8)).toThrow(INVALID_PAGE_RANGE);
  });
});
