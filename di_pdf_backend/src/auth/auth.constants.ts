/** Minimum gap between two activation emails, or two password-reset emails, for the same account. */
export const RESEND_COOLDOWN_SECONDS = 60;

export const RESEND_TOO_SOON_MESSAGE = 'Please wait before requesting another verification link.';

/** How long an activation link works after it is sent (or resent). */
export const ACTIVATION_CODE_TTL_MINUTES = 10;

export const INVALID_ACTIVATION_MESSAGE = 'Invalid or expired activation code.';

/** Sent with 410 Gone; the viewer offers to resend the link. Mirrored in di_pdf_viewer `ACTIVATION_EXPIRED_STATUS`. */
export const ACTIVATION_EXPIRED_MESSAGE = 'Activation code has expired.';
export const GOOGLE_ACCOUNT_MESSAGE = 'This is a google login account.';

/**
 * Sign-in answer for an unknown email and for a wrong password alike, so the reply never reveals whether an account
 * exists. The viewer shows "Email or password is incorrect" for it.
 */
export const INVALID_CREDENTIALS_MESSAGE = 'Email or password is incorrect.';

/** Google sign-in with an email that already has a password account. */
export const PASSWORD_ACCOUNT_MESSAGE = 'This account has a password.';

/** `?error=` values the viewer's sign-in page understands after a Google redirect. */
export const GOOGLE_SIGNIN_ERROR = {
  /** The email belongs to a password account: sign in with email and password instead. */
  DEFAULT_ACCOUNT: 'default-account',
  /** Cancelled at Google, or anything else went wrong: try again. */
  FAILED: 'google-failed',
} as const;

/** How long a password-reset link works. */
export const RESET_TOKEN_TTL_MINUTES = 30;

/** Bytes of randomness in a reset token (sent as hex; only its SHA-256 is stored). */
export const RESET_TOKEN_BYTES = 32;

/**
 * 8+ characters with an uppercase letter, a lowercase letter, a digit and a symbol.
 * Mirrors `isValidPassword` in `di_pdf_viewer/src/utils/validation.ts`.
 */
export const STRONG_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;

export const WEAK_PASSWORD_MESSAGE =
  'Password must be at least 8 characters with an uppercase letter, a lowercase letter, a digit and a symbol.';

export const WRONG_CURRENT_PASSWORD_MESSAGE = 'Current password is incorrect.';

export const SAME_PASSWORD_MESSAGE = 'The new password must be different from the current one.';

export const INVALID_RESET_LINK_MESSAGE = 'Invalid or expired reset link.';
