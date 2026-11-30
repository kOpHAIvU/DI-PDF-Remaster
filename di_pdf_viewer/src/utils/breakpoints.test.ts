import { act, renderHook } from '@testing-library/react';

import { useBreakpoint, useMediaQuery } from '~/hooks/useBreakpoint';

import { BREAKPOINTS, breakpointForWidth, mediaDown, mediaUp } from './breakpoints';

/** Minimal matchMedia that understands the min-/max-width queries built by `mediaUp` / `mediaDown`. */
function mockViewport(initialWidth: number) {
  let width = initialWidth;
  const listeners = new Set<() => void>();
  const matches = (query: string) => {
    const min = /min-width:\s*([\d.]+)px/.exec(query);
    const max = /max-width:\s*([\d.]+)px/.exec(query);
    return (!min || width >= Number(min[1])) && (!max || width <= Number(max[1]));
  };
  window.matchMedia = ((query: string) => ({
    get matches() {
      return matches(query);
    },
    media: query,
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  })) as unknown as typeof window.matchMedia;

  return (nextWidth: number) => {
    width = nextWidth;
    listeners.forEach((cb) => cb());
  };
}

describe('breakpoint utils', () => {
  it('mirror the Tailwind v4 defaults', () => {
    expect(BREAKPOINTS).toEqual({ sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 });
    expect(mediaUp('md')).toBe('(min-width: 768px)');
    expect(mediaDown('md')).toBe('(max-width: 767.98px)');
  });

  it('resolves the current breakpoint for a width', () => {
    expect(breakpointForWidth(375)).toBe('base');
    expect(breakpointForWidth(640)).toBe('sm');
    expect(breakpointForWidth(1023)).toBe('md');
    expect(breakpointForWidth(1600)).toBe('2xl');
  });
});

describe('useBreakpoint', () => {
  it('reports phone / tablet / desktop and updates on resize', () => {
    const resize = mockViewport(375);
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toMatchObject({ current: 'base', isMobile: true, md: false });

    act(() => resize(800));
    expect(result.current).toMatchObject({ current: 'md', isMobile: false, isTablet: true, isDesktop: false });

    act(() => resize(1300));
    expect(result.current).toMatchObject({ current: 'xl', isDesktop: true, lg: true });
  });

  it('useMediaQuery matches max-width queries', () => {
    mockViewport(500);
    const { result } = renderHook(() => useMediaQuery(mediaDown('sm')));
    expect(result.current).toBe(true);
  });
});
