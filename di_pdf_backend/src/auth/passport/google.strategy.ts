import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallBack } from 'passport-google-oauth20';

import { AuthService } from '../auth.service';
import googleOauthConfig from '../config/google-oauth.config';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(GoogleStrategy.name);

  constructor(
    @Inject(googleOauthConfig.KEY) private googleConfiguration: ConfigType<typeof googleOauthConfig>,
    private authService: AuthService,
  ) {
    super({
      clientID: googleConfiguration.clientId,
      clientSecret: googleConfiguration.clientSecret,
      callbackURL: googleConfiguration.callbackURL,
      scope: ['email', 'profile'],
    });
  }

  async validate(accessToken: string, refreshToken: string, profile: any, done: VerifyCallBack) {
    try {
      const user = await this.authService.validateGoogleUser({
        gmail: profile.emails[0].value,
        fullName: profile.name?.givenName || '',
      });
      done(null, user);
    } catch (error) {
      this.logger.warn(`Google auth failed: ${error instanceof Error ? error.message : String(error)}`);
      // The guard turns the message into the right `?error=` on the sign-in page.
      return done(null, false, { message: error instanceof Error ? error.message : undefined });
    }
  }
}
