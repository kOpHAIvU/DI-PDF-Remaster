import { describe, expect, it } from 'vitest';

import { formatRelative } from './date';

const now = new Date(2026, 11, 4, 12, 0, 0);
const ago = (ms: number) => new Date(now.getTime() - ms);
const HOUR = 3_600_000;

describe('formatRelative', () => {
  it('uses relative times in English', () => {
    expect(formatRelative(ago(10_000), 'en', now)).toBe('now');
    expect(formatRelative(ago(5 * 60_000), 'en', now)).toBe('5 minutes ago');
    expect(formatRelative(ago(2 * HOUR), 'en', now)).toBe('2 hours ago');
    expect(formatRelative(new Date(2026, 11, 3, 18, 0), 'en', now)).toBe('yesterday');
    expect(formatRelative(new Date(2026, 11, 1, 9, 0), 'en', now)).toBe('3 days ago');
  });

  it('switches to a date after 3 days, with the year only when it differs', () => {
    expect(formatRelative(new Date(2026, 10, 28, 16, 40), 'en', now)).toBe('Nov 28');
    expect(formatRelative(new Date(2025, 10, 28, 16, 40), 'en', now)).toBe('Nov 28, 2025');
  });

  it('follows the language', () => {
    expect(formatRelative(ago(2 * HOUR), 'vi', now)).toBe('2 giờ trước');
    expect(formatRelative(new Date(2026, 11, 3, 18, 0), 'vi', now)).toBe('Hôm qua');
  });

  it('accepts an ISO string', () => {
    expect(formatRelative(ago(2 * HOUR).toISOString(), 'en', now)).toBe('2 hours ago');
  });
});
