export const ROUTES = {
  HOME: '/',
  AUTH: {
    SIGN_IN: '/auth/signin',
    SIGN_UP: '/auth/signup',
    ACTIVATE: '/auth/activate',
  },
  FILE: {
    PATTERN: '/file/:id',
    detail: (id: string) => `/file/${id}`,
  },
  NOT_FOUND: '*',
} as const;

export type AppRoutePath =
  | typeof ROUTES.HOME
  | typeof ROUTES.AUTH.SIGN_IN
  | typeof ROUTES.AUTH.SIGN_UP
  | typeof ROUTES.AUTH.ACTIVATE
  | typeof ROUTES.FILE.PATTERN;
