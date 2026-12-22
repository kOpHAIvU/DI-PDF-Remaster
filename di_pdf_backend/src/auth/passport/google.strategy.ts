import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, VerifyCallback } from 'passport-google-oauth20';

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

  async validate(accessToken: string, refreshToken: string, profile: Profile, done: VerifyCallback) {
    try {
      const gmail = profile.emails?.[0]?.value;
      if (!gmail) throw new Error('The Google account shared no email address');
      const user = await this.authService.validateGoogleUser({
        gmail,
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
