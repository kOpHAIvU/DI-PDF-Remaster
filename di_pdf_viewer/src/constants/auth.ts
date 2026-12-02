/**
 * Wait before the verification link can be resent. Mirrors `RESEND_COOLDOWN_SECONDS` in
 * `di_pdf_backend/src/auth/auth.constants.ts`, which is the real gate (it answers 429 with `retryAfter`).
 */
export const RESEND_COOLDOWN_SECONDS = 60;

/** The backend's answer when a resend comes before the cooldown ends (body carries `retryAfter` seconds). */
export const TOO_MANY_REQUESTS = 429;

/** `POST /auth/verify-code` answers 410 Gone, with the account's `gmail`, when the link has expired. */
export const ACTIVATION_EXPIRED_STATUS = 410;

/** Minutes an activation link works. Mirrors `ACTIVATION_CODE_TTL_MINUTES` in the backend's `auth.constants.ts`. */
export const ACTIVATION_LINK_MINUTES = 10;

/** Minutes a password-reset link works. Mirrors `RESET_TOKEN_TTL_MINUTES` in the backend's `auth.constants.ts`. */
export const RESET_LINK_MINUTES = 30;

/** Props for every email input: email keyboard on phones, no autocapitalised first letter, no spellcheck. */
export const EMAIL_INPUT_PROPS = {
  type: 'email',
  inputMode: 'email',
  autoCapitalize: 'none',
  spellCheck: false,
} as const;
