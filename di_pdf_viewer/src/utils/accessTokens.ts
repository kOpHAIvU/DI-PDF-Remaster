import { ENV } from '~/config/env';
import { AccessToken } from '~/services/types';

const DAY = 24 * 60 * 60 * 1000;

export const isTokenExpired = (token: Pick<AccessToken, 'expiresAt'>, now: Date = new Date()) =>
  new Date(token.expiresAt).getTime() <= now.getTime();

/** Whole days until the token expires, rounded up: a token that expires in 3 hours has 1 day left. */
export const tokenDaysLeft = (token: Pick<AccessToken, 'expiresAt'>, now: Date = new Date()) =>
  Math.max(0, Math.ceil((new Date(token.expiresAt).getTime() - now.getTime()) / DAY));

export const countActiveTokens = (tokens: Pick<AccessToken, 'expiresAt'>[], now: Date = new Date()) =>
  tokens.filter((token) => !isTokenExpired(token, now)).length;

/** The API's absolute address, for clients that run outside the browser. */
export function absoluteApiUrl(base: string = ENV.BE_URI, origin: string = window.location.origin) {
  const url = new URL(base || '/', origin);
  // `ENV.BE_URI` has no trailing slash; only an empty base leaves the bare "/".
  return url.pathname === '/' && !url.search ? url.origin : url.href;
}

/** A ready-to-paste `mcpServers` entry for Claude Desktop, Claude Code and other MCP clients. */
/** `appUrl` has no trailing slash, like `ENV.FE_URI`. */
export function buildMcpClientConfig(token: string, apiUrl: string = absoluteApiUrl(), appUrl: string = ENV.FE_URI) {
  return JSON.stringify(
    {
      mcpServers: {
        'di-pdf': {
          command: 'uvx',
          args: ['di-pdf-mcp'],
          env: { DIPDF_TOKEN: token, DIPDF_API_URL: apiUrl, DIPDF_APP_URL: appUrl },
        },
      },
    },
    null,
    2,
  );
}
