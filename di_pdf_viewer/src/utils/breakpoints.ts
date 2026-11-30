/**
 * Responsive breakpoints, in px. They mirror Tailwind v4's defaults (`sm:` … `2xl:`), so a CSS class like `md:flex`
 * and `useBreakpoint().md` always switch at the same width. Change them together with any `--breakpoint-*`
 * override in `src/index.css`.
 *
 * Prefer Tailwind variants (`hidden md:block`) for layout. Use these utilities only when the *rendered output*
 * differs (e.g. icon-only buttons, a docked popup), via `~/hooks/useBreakpoint`.
 */
export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

export type Breakpoint = keyof typeof BREAKPOINTS;

export const BREAKPOINT_ORDER = Object.keys(BREAKPOINTS) as Breakpoint[];

/** `(min-width: …)` query: matches at `breakpoint` and wider (same as Tailwind's `md:`). */
export const mediaUp = (breakpoint: Breakpoint) => `(min-width: ${BREAKPOINTS[breakpoint]}px)`;

/** `(max-width: …)` query: matches below `breakpoint` (same as Tailwind's `max-md:`). */
export const mediaDown = (breakpoint: Breakpoint) => `(max-width: ${BREAKPOINTS[breakpoint] - 0.02}px)`;

/** Largest breakpoint reached at `width`, or `'base'` below `sm`. */
export const breakpointForWidth = (width: number): Breakpoint | 'base' =>
  BREAKPOINT_ORDER.reduce<Breakpoint | 'base'>(
    (current, name) => (width >= BREAKPOINTS[name] ? name : current),
    'base',
  );
