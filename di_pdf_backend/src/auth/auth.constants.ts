/** Minimum gap between two activation emails, or two password-reset emails, for the same account. */
export const RESEND_COOLDOWN_SECONDS = 60;

export const RESEND_TOO_SOON_MESSAGE = 'Please wait before requesting another verification link.';

export const GOOGLE_ACCOUNT_MESSAGE = 'This is a google login account.';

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
