import { describe, expect, it } from 'vitest';

import { getAvatarUrl, getInitials } from './user';

describe('getInitials', () => {
  it('takes the first letter of the first and last words', () => {
    expect(getInitials('Vu Le')).toBe('VL');
    expect(getInitials('Nguyen Van An')).toBe('NA');
  });

  it('uses one letter for a single word', () => {
    expect(getInitials('Vu')).toBe('V');
  });

  it('upper-cases and keeps Vietnamese letters', () => {
    expect(getInitials('đức lê')).toBe('ĐL');
  });

  it('ignores extra spaces', () => {
    expect(getInitials('  Vu   Le  ')).toBe('VL');
  });

  it('is empty for a missing or blank name', () => {
    expect(getInitials(undefined)).toBe('');
    expect(getInitials(null)).toBe('');
    expect(getInitials('   ')).toBe('');
  });
});

describe('getAvatarUrl', () => {
  it('returns the URL when there is one', () => {
    expect(getAvatarUrl('https://example.com/a.webp')).toBe('https://example.com/a.webp');
  });

  it('returns undefined for a missing or blank URL, so the initials show', () => {
    expect(getAvatarUrl(null)).toBeUndefined();
    expect(getAvatarUrl('  ')).toBeUndefined();
  });
});
