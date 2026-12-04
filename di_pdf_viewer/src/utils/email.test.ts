import { describe, expect, it } from 'vitest';

import { maskEmail } from './email';

describe('maskEmail', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskEmail('hoangle293vu@gmail.com')).toBe('h*****@gmail.com');
  });

  it('uses the same number of stars whatever the name length', () => {
    expect(maskEmail('a@example.com')).toBe('a*****@example.com');
    expect(maskEmail('anna.nguyen@example.com')).toBe('a*****@example.com');
  });

  it('leaves text without an address unchanged', () => {
    expect(maskEmail('not-an-email')).toBe('not-an-email');
    expect(maskEmail('@example.com')).toBe('@example.com');
  });
});
