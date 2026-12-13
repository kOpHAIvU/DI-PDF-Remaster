declare module 'js-cookie' {
  const Cookies: any;
  export default Cookies;
}

/** The running build (src/utils/appVersion.ts): type `__APP_VERSION__` in the DevTools console. */
interface Window {
  __APP_VERSION__?: { version: string; commit: string; builtAt: string; label: string };
}
