export type AccountError = 'default-account' | 'gmail-account' | undefined;

export interface FieldErrors {
  email?: string | null;
  password?: string | null;
}
