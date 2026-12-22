import type { IncomingHttpHeaders } from 'http';

/** What `JwtStrategy` puts on the request. */
export interface AuthUser {
  _id: string;
  username: string;
}

export interface AuthenticatedRequest {
  user: AuthUser;
}

/** `@Public()` routes: `user` is set only when a valid token was sent (passport leaves `false` otherwise, so use `?.`). */
export interface PublicRequest {
  headers: IncomingHttpHeaders;
  user?: AuthUser;
}
