import { RESEND_COOLDOWN_SECONDS } from '~/constants/auth';
import { ApiError } from '~/services/apiClient';

/** Seconds the server says to wait (429 `retryAfter`), else the default cooldown. */
export const retryAfterSeconds = (error: ApiError): number => {
  const retryAfter = (error.body as { retryAfter?: unknown } | undefined)?.retryAfter;
  return typeof retryAfter === 'number' && retryAfter > 0 ? retryAfter : RESEND_COOLDOWN_SECONDS;
};

/** Epoch ms when a resend button unlocks, `seconds` from now. */
export const unlockAt = (seconds: number): number => Date.now() + seconds * 1000;
