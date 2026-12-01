import { describe, expect, it } from 'vitest';

import { formatBytes } from './file';

describe('formatBytes', () => {
  it('uses decimal units, like the backend quota', () => {
    expect(formatBytes(0, 'en')).toBe('0 B');
    expect(formatBytes(999, 'en')).toBe('999 B');
    expect(formatBytes(1_536_000, 'en')).toBe('1.5 MB');
    expect(formatBytes(1_000_000_000, 'en')).toBe('1 GB');
  });

  it('stops at GB', () => {
    expect(formatBytes(2_500_000_000_000, 'en')).toBe('2,500 GB');
  });

  it('formats the number for the language', () => {
    expect(formatBytes(1_536_000, 'vi')).toBe('1,5 MB');
  });

  it('never shows a negative size', () => {
    expect(formatBytes(-10, 'en')).toBe('0 B');
  });
});
