import type { AuthService } from './auth.service';
import type { IncomingHttpHeaders } from 'http';

export interface JwtPayload {
  sub: string;
  username: string;
}

/** What `GoogleStrategy` puts on the request: the existing account, or the one it just created. */
export type GoogleSignIn = Awaited<ReturnType<AuthService['validateGoogleUser']>>;

export interface GoogleCallbackRequest {
  headers: IncomingHttpHeaders;
  user?: GoogleSignIn;
}
