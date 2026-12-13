/**
 * The one id the static export (STATIC_EXPORT=true) builds for `/file/[id]` and `/files/[id]`. CloudFront serves that
 * page for every real id (deploy/cloudfront/viewer-request.js), and `useRouteId` reads the real id from the URL.
 */
export const STATIC_ROUTE_ID = '_';

export const ROUTES = {
  HOME: '/',
  AUTH: {
    SIGN_IN: '/auth/signin',
    SIGN_UP: '/auth/signup',
    ACTIVATE: '/auth/activate',
    VERIFY_EMAIL: '/auth/verify-email',
    // URLs, not secrets: the rule only sees "password" in the key name.
    // eslint-disable-next-line sonarjs/no-hardcoded-passwords
    FORGOT_PASSWORD: '/auth/forgot-password',
    // eslint-disable-next-line sonarjs/no-hardcoded-passwords
    RESET_PASSWORD: '/auth/reset-password',
  },
  FILE: {
    detail: (id: string) => `/file/${id}`,
    /** Opens the viewer on a page with every match of `q` highlighted. */
    atPage: (id: string, page: number, q?: string) =>
      `/file/${id}?${new URLSearchParams(q ? { page: String(page), q } : { page: String(page) }).toString()}`,
  },
  FILES: '/files',
  FOLDER: (id: string) => `/files/${id}`,
  SHARED: '/shared',
  STARRED: '/starred',
  TRASH: '/trash',
  SEARCH: '/search',
  NOTIFICATIONS: '/notifications',
  NOTIFICATION_SETTINGS: '/settings/notifications',
  UNSUBSCRIBE: '/unsubscribe',
  /** Home with the change-password dialog open (from a security notification). */
  // eslint-disable-next-line sonarjs/no-hardcoded-passwords
  CHANGE_PASSWORD: '/?account=password',
} as const;
