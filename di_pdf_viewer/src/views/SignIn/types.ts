/** `?error=` values the backend redirects to /auth/signin with. */
export type AccountError = 'default-account' | 'gmail-account' | 'google-failed' | undefined;

/** Failed sign-in that isn't tied to one field. */
export type SubmitError = 'invalid-credentials' | 'inactive' | 'network' | null;

export interface FieldErrors {
  email?: string | null;
  password?: string | null;
}
