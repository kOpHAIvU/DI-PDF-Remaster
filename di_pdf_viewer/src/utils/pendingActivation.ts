/**
 * The address a sign-up just sent an activation email to, kept for the "Check your email" page.
 * Session storage (not the URL), so the address stays out of history and server logs but survives a reload.
 */
const STORAGE_KEY = 'di-pdf:pending-activation';

export interface PendingActivation {
  gmail: string;
  /** Epoch ms when the last activation email was sent. */
  sentAt: number;
}

export const savePendingActivation = (pending: PendingActivation): void => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch {
    // Storage unavailable (private mode): the page falls back to sending the user to sign up.
  }
};

export const readPendingActivation = (): PendingActivation | null => {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<PendingActivation> | null;
    return typeof value?.gmail === 'string' && typeof value.sentAt === 'number'
      ? { gmail: value.gmail, sentAt: value.sentAt }
      : null;
  } catch {
    return null;
  }
};
