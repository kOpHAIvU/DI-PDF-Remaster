/** Lifetimes offered when creating a token. Mirrors `ACCESS_TOKEN_EXPIRY_DAYS` in `di_pdf_backend`. */
export const ACCESS_TOKEN_EXPIRY_DAYS = [30, 90, 365] as const;

export const DEFAULT_ACCESS_TOKEN_EXPIRY_DAYS = 90;

/** Mirrors `ACCESS_TOKEN_NAME_MAX_LENGTH` in `di_pdf_backend`. */
export const ACCESS_TOKEN_NAME_MAX_LENGTH = 100;

/** An active token this close to its expiry shows a "N days left" badge. */
export const EXPIRING_SOON_DAYS = 7;

/** The MCP server's README: setup for each client. */
export const MCP_SETUP_GUIDE_URL = 'https://github.com/kOpHAIvU/DI-PDF-Remaster/tree/production/di_pdf_mcp#readme';

/** Rows shown while the list loads. */
export const SKELETON_ROWS = 2;

/** Mirrors `MAX_ACTIVE_ACCESS_TOKENS` in `di_pdf_backend`; the list answers the live value. */
export const MAX_ACTIVE_ACCESS_TOKENS = 10;
