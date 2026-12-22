import { describe, expect, it } from 'vitest';

import { absoluteApiUrl, buildMcpClientConfig, countActiveTokens, isTokenExpired, tokenDaysLeft } from './accessTokens';

const now = new Date('2026-12-22T12:00:00Z');
const at = (hours: number) => ({ expiresAt: new Date(now.getTime() + hours * 3_600_000).toISOString() });

describe('access token helpers', () => {
  it('tells expired tokens apart and counts the active ones', () => {
    expect(isTokenExpired(at(-1), now)).toBe(true);
    expect(isTokenExpired(at(0), now)).toBe(true);
    expect(isTokenExpired(at(1), now)).toBe(false);
    expect(countActiveTokens([at(-5), at(5), at(500)], now)).toBe(2);
  });

  it('rounds the days left up', () => {
    expect(tokenDaysLeft(at(3), now)).toBe(1);
    expect(tokenDaysLeft(at(24 * 7), now)).toBe(7);
    expect(tokenDaysLeft(at(-3), now)).toBe(0);
  });

  it('makes the API address absolute', () => {
    expect(absoluteApiUrl('http://localhost:8081/api', 'http://localhost:3000')).toBe('http://localhost:8081/api');
    expect(absoluteApiUrl('/api', 'https://dipdf.app')).toBe('https://dipdf.app/api');
    expect(absoluteApiUrl('', 'https://dipdf.app')).toBe('https://dipdf.app');
  });

  it('builds a client configuration with the token filled in', () => {
    const config = JSON.parse(buildMcpClientConfig('dipdf_pat_x', 'https://api.example/api', 'https://dipdf.app'));
    expect(config).toEqual({
      mcpServers: {
        'di-pdf': {
          command: 'uvx',
          args: ['di-pdf-mcp'],
          env: {
            DIPDF_TOKEN: 'dipdf_pat_x',
            DIPDF_API_URL: 'https://api.example/api',
            DIPDF_APP_URL: 'https://dipdf.app',
          },
        },
      },
    });
  });
});
