export const SESSION_DAYS = 10;

/** Backend error messages mapped to the field + i18n key they belong to. */
export const LOGIN_FIELD_ERRORS: Record<string, string> = {
  'Gmail has been used.': 'validation.gmailUsed',
  "Account isn't active yet.": 'validation.accountInactive',
};

export const GOOGLE_ACCOUNT_ERROR = 'This is a google login account.';
