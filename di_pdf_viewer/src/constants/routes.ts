export const ROUTES = {
  HOME: '/',
  AUTH: {
    SIGN_IN: '/auth/signin',
    SIGN_UP: '/auth/signup',
    ACTIVATE: '/auth/activate',
  },
  FILE: {
    detail: (id: string) => `/file/${id}`,
  },
} as const;
