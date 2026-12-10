import { describe, expect, it } from 'vitest';

import { checkPageRange } from './pageRange';

describe('checkPageRange', () => {
  it('keeps every page when empty', () => {
    expect(checkPageRange('', 8)).toEqual({ valid: true, pages: 8 });
    expect(checkPageRange(' ', null)).toEqual({ valid: true, pages: null });
  });

  it('counts single pages, ranges and an open end', () => {
    expect(checkPageRange('1-3, 5, 8-', 9)).toEqual({ valid: true, pages: 6 });
    expect(checkPageRange('2', 2)).toEqual({ valid: true, pages: 1 });
  });

  it.each(['0', '9-12', '3-1', '1-3, 2', '5, 3', '1,,2', 'a'])('refuses %s', (text) => {
    expect(checkPageRange(text, 8).valid).toBe(false);
  });

  it('checks only the form when the page count is unknown', () => {
    expect(checkPageRange('1-3, 40', null)).toEqual({ valid: true, pages: 4 });
    expect(checkPageRange('2-', null)).toEqual({ valid: true, pages: null });
    expect(checkPageRange('5, 3', null).valid).toBe(false);
  });
});
