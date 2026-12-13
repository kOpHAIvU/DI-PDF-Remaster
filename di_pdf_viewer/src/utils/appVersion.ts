import { ENV } from '~/config/env';

/** This build: the `package.json` version, the commit it was built from and when (next.config.ts). */
export const appVersion = () => ({
  version: ENV.APP_VERSION,
  commit: ENV.APP_COMMIT,
  builtAt: ENV.APP_BUILT_AT,
  label: `${ENV.APP_VERSION}+${ENV.APP_COMMIT}`,
});

/**
 * Prints the build once per page load in DevTools and keeps it on `window.__APP_VERSION__`, so anyone can tell which
 * deploy they are looking at. The same values are in `/version.json` on the deployed site.
 */
export function logAppVersion() {
  if (typeof window === 'undefined' || window.__APP_VERSION__) return;
  const info = appVersion();
  window.__APP_VERSION__ = info;
  const built = info.builtAt ? ` · built ${info.builtAt.replace('T', ' ').slice(0, 16)} UTC` : '';
  // The one intended console line of the app: the build a bug report comes from.
  // eslint-disable-next-line no-console
  console.info(`%cDI-PDF viewer%c ${info.label}${built}`, 'font-weight:bold;color:#2563eb', 'color:inherit');
}
