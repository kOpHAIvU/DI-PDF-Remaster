import { registerAs } from '@nestjs/config';

export default registerAs('googleOauth', () => ({
  // Empty when unset: passport then refuses to start, naming the missing option.
  clientId: process.env.GOOGLE_CLIENT_ID ?? '',
  clientSecret: process.env.GOOGLE_SECRET ?? '',
  callbackURL: process.env.GOOGLE_CALLBACK_URL ?? '',
}));
