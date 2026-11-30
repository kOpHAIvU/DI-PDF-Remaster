/**
 * Wait before the verification link can be resent. Mirrors `RESEND_COOLDOWN_SECONDS` in
 * `di_pdf_backend/src/auth/auth.constants.ts`, which is the real gate (it answers 429 with `retryAfter`).
 */
export const RESEND_COOLDOWN_SECONDS = 60;
