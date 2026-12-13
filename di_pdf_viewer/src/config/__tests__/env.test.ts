import { afterEach, describe, expect, it, vi } from 'vitest';

describe('ENV', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('drops a trailing slash from the app, API and socket addresses', async () => {
    vi.stubEnv('NEXT_PUBLIC_FE_URI', 'https://app.example.com/');
    vi.stubEnv('NEXT_PUBLIC_BE_URI', 'https://api.example.com/api/');
    vi.stubEnv('NEXT_PUBLIC_SOCKET_URI', 'https://api.example.com//');
    const { ENV } = await import('~/config/env');

    expect(ENV.FE_URI).toBe('https://app.example.com');
    expect(ENV.BE_URI).toBe('https://api.example.com/api');
    expect(ENV.SOCKET_URI).toBe('https://api.example.com');
  });
});
