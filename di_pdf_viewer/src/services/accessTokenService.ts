import { apiRequest } from './apiClient';
import { AccessTokenList, CreatedAccessToken } from './types';

/** Personal access tokens for the MCP server (docs/design/mcp-server-design.md, section 3). Needs the sign-in JWT. */
export const accessTokenService = {
  list: async () => (await apiRequest<AccessTokenList>('/auth/tokens')).data,

  create: async (name: string, expiresInDays: number) =>
    (await apiRequest<CreatedAccessToken>('/auth/tokens', { method: 'POST', body: { name, expiresInDays } })).data,

  /** Revokes an active token, or removes an expired one from the list. */
  revoke: async (id: string) => {
    await apiRequest<unknown>(`/auth/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
