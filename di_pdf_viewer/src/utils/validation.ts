const PASSWORD_MIN_LENGTH = 8;

const hasWhitespace = (value: string) => /\s/.test(value);

/** `local@domain.tld`: one "@", no whitespace, a dot inside the domain. (No regex → no backtracking.) */
export const isValidEmail = (email: string) => {
  const parts = email.split('@');
  if (parts.length !== 2 || hasWhitespace(email)) return false;
  const [local, domain] = parts;
  const dot = domain.lastIndexOf('.');
  return local.length > 0 && dot > 0 && dot < domain.length - 1;
};

/** 8+ chars with upper, lower, digit and symbol. Shared by SignIn and SignUp. */
export const isValidPassword = (password: string) =>
  password.length >= PASSWORD_MIN_LENGTH &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /\d/.test(password) &&
  /[!@#$%^&*(),.?":{}|<>]/.test(password);

/** Returns an i18n key for the email error, or null when valid. */
export const getEmailError = (email: string): string | null => {
  if (!email) return 'validation.required';
  if (!isValidEmail(email)) return 'validation.invalidEmail';
  return null;
};

/** Returns `key` (default `validation.required`) for an empty value, or null. */
export const getRequiredError = (value: string, key = 'validation.required'): string | null => (value ? null : key);

export const getPasswordError = (password: string): string | null =>
  isValidPassword(password) ? null : 'validation.invalidPassword';
