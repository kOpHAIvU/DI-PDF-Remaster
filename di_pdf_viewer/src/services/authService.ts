import { ENV } from '~/config/env';

import { apiRequest } from './apiClient';
import { ActivationResend, ActivationResult, RegisterPayload, TokenPayload } from './types';

export const authService = {
  googleLoginUrl: `${ENV.BE_URI}/auth/google/callback`,

  login: (gmail: string, password: string) =>
    apiRequest<TokenPayload>('/auth/login', { method: 'POST', body: { gmail, password }, auth: false }),

  register: (payload: RegisterPayload) =>
    apiRequest<ActivationResend>('/auth/register', { method: 'POST', body: payload, auth: false }),

  /** Resend from the "Check your email" page. 429 + `retryAfter` while cooling down. */
  resendVerificationLink: (gmail: string) =>
    apiRequest<ActivationResend>('/auth/send-link', { method: 'POST', body: { gmail }, auth: false }),

  /** Resend from an expired activation link; restarts the link's expiry. 429 + `retryAfter` while cooling down. */
  resendActivation: (codeId: string) =>
    apiRequest<ActivationResend>('/auth/resend-activation', { method: 'POST', body: { codeId }, auth: false }),

  /** Always answers the same, whether or not the account exists. */
  forgotPassword: (gmail: string) =>
    apiRequest<unknown>('/auth/forgot-password', { method: 'POST', body: { gmail }, auth: false }),

  resetPassword: (token: string, newPassword: string) =>
    apiRequest<unknown>('/auth/reset-password', { method: 'POST', body: { token, newPassword }, auth: false }),

  /** Signed-in email/password accounts only. */
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<unknown>('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),

  verifyCode: (codeId: string) =>
    apiRequest<ActivationResult>('/auth/verify-code', {
      method: 'POST',
      query: { codeId },
      body: { codeId },
      auth: false,
    }),
};
