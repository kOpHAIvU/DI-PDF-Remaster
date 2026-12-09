import { describe, expect, it } from 'vitest';

import { isTypingTarget } from './keyboard';

const element = (html: string) => {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  return wrapper.firstElementChild as HTMLElement;
};

describe('isTypingTarget', () => {
  it.each([
    ['<input type="text" />', true],
    ['<input type="search" />', true],
    ['<textarea></textarea>', true],
    ['<select></select>', true],
    ['<input type="checkbox" />', false],
    ['<button>Save</button>', false],
    ['<div></div>', false],
  ])('%s → %s', (html, expected) => {
    expect(isTypingTarget(element(html))).toBe(expected);
  });

  it('treats contenteditable as typing', () => {
    const div = element('<div contenteditable="true"></div>');
    // jsdom does not compute isContentEditable from the attribute.
    Object.defineProperty(div, 'isContentEditable', { value: true });
    expect(isTypingTarget(div)).toBe(true);
  });

  it('ignores non-elements', () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget(window)).toBe(false);
  });
});
