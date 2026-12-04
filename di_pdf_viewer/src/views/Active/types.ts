/** What /auth/activate shows. `expired` keeps the account's address when the backend sent it. */
export type ActivationView =
  { status: 'verifying' } | { status: 'expired'; gmail?: string } | { status: 'invalid' } | { status: 'failed' };

export interface ExpiredLinkProps {
  codeId: string;
  gmail?: string;
  /** The code stopped matching an account while the page was open (e.g. activated in another tab). */
  onInvalid: () => void;
}
