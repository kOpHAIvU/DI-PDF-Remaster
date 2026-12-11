import { beforeEach, describe, expect, it } from 'vitest';

import { ONBOARDING_KEY } from '~/constants/onboarding';

import { hideOnboarding, markOnboardingStep, readOnboarding } from '../onboarding';
import { parseSharedLink } from '../sharedLink';

describe('onboarding storage', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts empty and not hidden', () => {
    expect(readOnboarding('u1')).toEqual({ hidden: false, steps: {} });
    expect(readOnboarding(undefined)).toEqual({ hidden: false, steps: {} });
  });

  it('keeps the first date a step was done', () => {
    markOnboardingStep('u1', 'markup');
    const first = readOnboarding('u1').steps.markup;
    expect(first).toEqual(expect.any(String));
    markOnboardingStep('u1', 'markup');
    expect(readOnboarding('u1').steps.markup).toBe(first);
  });

  it('keeps each user apart', () => {
    markOnboardingStep('u1', 'markup');
    hideOnboarding('u1');
    expect(readOnboarding('u2')).toEqual({ hidden: false, steps: {} });
    expect(readOnboarding('u1').hidden).toBe(true);
  });

  it('ignores broken or unknown data', () => {
    window.localStorage.setItem(`${ONBOARDING_KEY}u1`, '{not json');
    expect(readOnboarding('u1')).toEqual({ hidden: false, steps: {} });
    window.localStorage.setItem(
      `${ONBOARDING_KEY}u1`,
      JSON.stringify({ hidden: 'yes', steps: { bogus: 'x', share: 1 } }),
    );
    expect(readOnboarding('u1')).toEqual({ hidden: false, steps: {} });
  });
});

describe('parseSharedLink', () => {
  const origin = 'https://pdf.example.com';
  const sharedPath = '/file/abc123?shared=tok';

  it('keeps the file id and the share token', () => {
    expect(parseSharedLink(' https://pdf.example.com/file/abc123?shared=tok&x=1 ', origin)).toBe(sharedPath);
  });

  it('accepts a bare path and a link without a token', () => {
    expect(parseSharedLink(sharedPath, origin)).toBe(sharedPath);
    expect(parseSharedLink('https://pdf.example.com/file/abc123', origin)).toBe('/file/abc123');
  });

  it.each([
    '',
    'hello',
    'https://evil.example.com/file/abc123?shared=tok',
    'https://pdf.example.com/files/abc123',
    'https://pdf.example.com/file/abc/def',
    ['javascript', 'alert(1)'].join(':'),
  ])('rejects %j', (text) => {
    expect(parseSharedLink(text, origin)).toBeNull();
  });
});
