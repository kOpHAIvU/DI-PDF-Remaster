import { afterEach, describe, expect, it, vi } from 'vitest';

import { appVersion, logAppVersion } from '~/utils/appVersion';

vi.mock('~/config/env', () => ({
  ENV: { APP_VERSION: '1.2.3', APP_COMMIT: 'abc1234', APP_BUILT_AT: '2026-12-13T15:00:00.000Z' },
}));

describe('appVersion', () => {
  afterEach(() => {
    delete window.__APP_VERSION__;
    vi.restoreAllMocks();
  });

  it('labels the build as version+commit', () => {
    expect(appVersion()).toEqual({
      version: '1.2.3',
      commit: 'abc1234',
      builtAt: '2026-12-13T15:00:00.000Z',
      label: '1.2.3+abc1234',
    });
  });

  it('logs once per page load and keeps the build on window', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    logAppVersion();
    logAppVersion();
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toContain('1.2.3+abc1234 · built 2026-12-13 15:00 UTC');
    expect(window.__APP_VERSION__?.label).toBe('1.2.3+abc1234');
  });
});
