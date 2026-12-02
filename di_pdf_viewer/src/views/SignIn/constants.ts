export const SESSION_DAYS = 10;

/** Backend error messages mapped to the field + i18n key they belong to. */
export const LOGIN_FIELD_ERRORS: Record<string, string> = {
  'Gmail has been used.': 'validation.gmailUsed',
};

/** Right password, account never activated: sign-in offers to resend the activation email. */
export const ACCOUNT_INACTIVE_ERROR = "Account isn't active yet.";

export const GOOGLE_ACCOUNT_ERROR = 'This is a google login account.';

/** Statuses from here up are server faults, not wrong credentials. */
export const SERVER_ERROR_STATUS = 500;
