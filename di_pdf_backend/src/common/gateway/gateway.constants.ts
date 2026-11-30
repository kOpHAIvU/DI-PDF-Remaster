/**
 * How long a socket's role on a file is trusted before it is re-checked against the database.
 * Keeps revoked or downgraded users from pushing live edits for longer than this, without a DB read per edit.
 */
export const ROLE_RECHECK_MS = 5000;
