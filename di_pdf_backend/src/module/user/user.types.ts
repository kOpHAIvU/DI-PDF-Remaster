/** `GET /user/storage`: bytes used by the caller's uploads and the quota. */
export interface StorageUsage {
  used: number;
  limit: number;
}

/**
 * `POST /auth/verify-code`. A first activation signs the user in; opening the same link again after that only
 * says so (no token), so an old activation email never works as a login link.
 */
export type ActivationResult = { access_token: string } | { alreadyActive: true };
