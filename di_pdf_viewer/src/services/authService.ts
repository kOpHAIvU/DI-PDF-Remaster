import { ENV } from '~/config/env';

import { apiRequest } from './apiClient';

interface TokenPayload {
  access_token: string;
}

interface RegisterPayload {
  fullName: string;
  gmail: string;
  password: string;
}

export const authService = {
  googleLoginUrl: `${ENV.BE_URI}/auth/google/callback`,

  login: (gmail: string, password: string) =>
    apiRequest<TokenPayload>('/auth/login', { method: 'POST', body: { gmail, password }, auth: false }),

  register: (payload: RegisterPayload) =>
    apiRequest<unknown>('/auth/register', { method: 'POST', body: payload, auth: false }),

  resendVerificationLink: (payload: RegisterPayload) =>
    apiRequest<unknown>('/auth/send-link', { method: 'POST', body: payload, auth: false }),

  verifyCode: (codeId: string) =>
    apiRequest<TokenPayload>('/auth/verify-code', {
      method: 'POST',
      query: { codeId },
      body: { codeId },
      auth: false,
    }),
};

export const SUCCESS_MESSAGE = 'Success';
