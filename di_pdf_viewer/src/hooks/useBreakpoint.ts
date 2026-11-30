import { useSyncExternalStore } from 'react';

import { Breakpoint, BREAKPOINT_ORDER, mediaUp } from '~/utils/breakpoints';

const canMatch = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/** Subscribes to a CSS media query; re-renders only when its match changes. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (!canMatch()) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => (canMatch() ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/** `true` at `breakpoint` and wider: the JS twin of Tailwind's `md:` / `lg:` … variants. */
export function useBreakpointUp(breakpoint: Breakpoint): boolean {
  return useMediaQuery(mediaUp(breakpoint));
}

export interface BreakpointState extends Record<Breakpoint, boolean> {
  /** Largest breakpoint currently reached, or `'base'` below `sm`. */
  current: Breakpoint | 'base';
  /** Below `md` (phones). */
  isMobile: boolean;
  /** `md` up to `lg` (tablets). */
  isTablet: boolean;
  /** `lg` and wider. */
  isDesktop: boolean;
}

/** All breakpoints at once: `const { isMobile, md } = useBreakpoint();` */
export function useBreakpoint(): BreakpointState {
  const sm = useBreakpointUp('sm');
  const md = useBreakpointUp('md');
  const lg = useBreakpointUp('lg');
  const xl = useBreakpointUp('xl');
  const xxl = useBreakpointUp('2xl');

  const reached: Record<Breakpoint, boolean> = { sm, md, lg, xl, '2xl': xxl };
  const current = [...BREAKPOINT_ORDER].reverse().find((name) => reached[name]) ?? 'base';

  return { ...reached, current, isMobile: !md, isTablet: md && !lg, isDesktop: lg };
}
