import { AuthUser } from '@/common/types/request.types';

import type { IncomingHttpHeaders } from 'http';

/** What a token may do. Phase 1 only issues `read`; `write` arrives with the Organize phase. */
export enum AccessTokenScope {
  READ = 'read',
}

/** Set on `req.user.accessToken` when a request was authenticated with an access token instead of a JWT. */
export interface AccessTokenIdentity {
  id: string;
  name: string;
  scope: AccessTokenScope;
  expiresAt: Date;
}

/** `req.user` for a request made with an access token: the JWT shape plus the token. */
export interface AccessTokenUser {
  _id: string;
  username: string;
  accessToken: AccessTokenIdentity;
}

/** The parts of the request `JwtAuthGuard` reads and writes when it checks an access token. */
export interface AccessTokenGuardRequest {
  headers: IncomingHttpHeaders;
  user?: unknown;
}

/** A request on `GET /auth/tokens/current`: signed in with a JWT, or with an access token (`accessToken` set). */
export interface AccessTokenRequest {
  user: AuthUser & { accessToken?: AccessTokenIdentity };
}

/** A token as listed to its owner. Never carries the secret or its hash. */
export interface AccessTokenSummary {
  id: string;
  name: string;
  lastFour: string;
  scope: AccessTokenScope;
  createdAt: Date;
  expiresAt: Date;
  lastUsedAt: Date | null;
}

export interface AccessTokenList {
  items: AccessTokenSummary[];
  /** Most tokens that may be active at once. */
  limit: number;
}

/** Answer to `POST /auth/tokens`: the only time the secret is sent. */
export interface CreatedAccessToken extends AccessTokenSummary {
  token: string;
}
