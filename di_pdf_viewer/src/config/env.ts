/** `https://x.com/` → `https://x.com`: every caller appends paths that start with `/`. */
const withoutTrailingSlash = (url: string) => {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end--;
  return url.slice(0, end);
};

/**
 * Single place that reads `process.env`. Next.js inlines `NEXT_PUBLIC_*` at build time; each variable must be
 * referenced by its full literal name for that to work.
 */
export const ENV = {
  BE_URI: withoutTrailingSlash(process.env.NEXT_PUBLIC_BE_URI ?? ''),
  /** Falls back to the current origin in the browser (empty during server rendering). */
  get FE_URI(): string {
    return withoutTrailingSlash(
      process.env.NEXT_PUBLIC_FE_URI ?? (typeof window === 'undefined' ? '' : window.location.origin),
    );
  },
  SOCKET_URI: withoutTrailingSlash(process.env.NEXT_PUBLIC_SOCKET_URI ?? ''),
  GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '',
  GOOGLE_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_API_KEY ?? '',
  /** Set by next.config.ts on every build. */
  APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0',
  APP_COMMIT: process.env.NEXT_PUBLIC_APP_COMMIT ?? 'unknown',
  APP_BUILT_AT: process.env.NEXT_PUBLIC_APP_BUILT_AT ?? '',
};
