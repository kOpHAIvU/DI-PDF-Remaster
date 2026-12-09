/**
 * Remembers whether this tab has moved between pages of the app, so "Back" can tell an in-app history entry from a
 * page opened straight from a link (where `router.back()` would leave the app).
 */
let lastPathname: string | null = null;
let visits = 0;

/** Called on every pathname change; repeated calls with the same path (Strict Mode, re-renders) count once. */
export function recordVisit(pathname: string) {
  if (pathname === lastPathname) return;
  lastPathname = pathname;
  visits += 1;
}

/** The current page was reached from another page of this app in the same tab. */
export const hasInAppHistory = () => visits > 1;

/** Test helper. */
export function resetNavigationHistory() {
  lastPathname = null;
  visits = 0;
}
