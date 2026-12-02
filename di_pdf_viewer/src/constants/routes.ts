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
  },
} as const;
