import { afterEach, describe, expect, it, vi } from 'vitest';

import { ENV } from '~/config/env';
import { appVersion, logAppVersion } from '~/utils/appVersion';

vi.mock('~/config/env', () => ({
  ENV: {
    get APP_VERSION() {
      return 'production-3';
    },
    APP_COMMIT: 'abc1234',
    APP_BUILT_AT: '2026-12-13T15:00:00.000Z',
  },
}));

describe('appVersion', () => {
  afterEach(() => {
    delete window.__APP_VERSION__;
    vi.restoreAllMocks();
  });

  it('labels a production build with its release number', () => {
    expect(appVersion()).toEqual({
      version: 'production-3',
      commit: 'abc1234',
      builtAt: '2026-12-13T15:00:00.000Z',
      label: 'production-3',
    });
  });

  it('labels any other build with its commit', () => {
    vi.spyOn(ENV, 'APP_VERSION', 'get').mockReturnValue('dev');
    expect(appVersion().label).toBe('dev+abc1234');
  });

  it('logs once per page load and keeps the build on window', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    logAppVersion();
    logAppVersion();
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toContain('production-3 · built 2026-12-13 15:00 UTC');
    expect(window.__APP_VERSION__?.label).toBe('production-3');
  });
});
