/** Every access token starts with this, so secret scanners (and `JwtAuthGuard`) can recognise one. */
export const ACCESS_TOKEN_PREFIX = 'dipdf_pat_';

/** Bytes of randomness after the prefix, sent as base64url. Only the SHA-256 of the whole token is stored. */
export const ACCESS_TOKEN_BYTES = 32;

/** Characters of the token kept in clear, so the user can tell tokens apart. */
export const ACCESS_TOKEN_VISIBLE_CHARS = 4;

/** Lifetimes a user can pick when creating a token. Mirrored in di_pdf_viewer `ACCESS_TOKEN_EXPIRY_DAYS`. */
export const ACCESS_TOKEN_EXPIRY_DAYS = [30, 90, 365] as const;

export const DEFAULT_ACCESS_TOKEN_EXPIRY_DAYS = 90;

/** Tokens that have not expired, per user. */
export const MAX_ACTIVE_ACCESS_TOKENS = 10;

export const ACCESS_TOKEN_NAME_MAX_LENGTH = 100;

/** "Last used" is written at most this often per token, so reads don't turn into writes. */
export const LAST_USED_RESOLUTION_MS = 60 * 60 * 1000;

/** Metadata key set by `@AllowAccessToken()`. */
export const ACCESS_TOKEN_SCOPE_KEY = 'accessTokenScope';

/** Answered with 401. The MCP server turns it into "Create a new one in Settings → Access tokens". */
export const INVALID_ACCESS_TOKEN_MESSAGE = 'The access token is invalid, expired or revoked.';

/** Answered with 403 on a route that isn't open to tokens, or needs a scope the token lacks. */
export const ACCESS_TOKEN_NOT_ALLOWED_MESSAGE = 'This request cannot be made with an access token.';

export const ACCESS_TOKEN_ONLY_MESSAGE = 'This request needs an access token.';

export const TOO_MANY_ACCESS_TOKENS_MESSAGE = `You can have at most ${MAX_ACTIVE_ACCESS_TOKENS} active access tokens. Revoke one first.`;

export const ACCESS_TOKEN_NOT_FOUND_MESSAGE = 'Access token not found.';

export const ACCESS_TOKEN_NAME_MESSAGE = `Name must be 1–${ACCESS_TOKEN_NAME_MAX_LENGTH} characters.`;
