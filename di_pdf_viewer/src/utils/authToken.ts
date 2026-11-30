import Cookies from 'js-cookie';

const TOKEN_COOKIE = 'DITokens';

type Listener = () => void;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach((listener) => listener());

export const getToken = (): string | undefined => Cookies.get(TOKEN_COOKIE);

/** `expires` is a number of days or an absolute date (js-cookie semantics). */
export const setToken = (token: string, expires: number | Date) => {
  Cookies.set(TOKEN_COOKIE, token, { expires });
  notify();
};

export const removeToken = () => {
  Cookies.remove(TOKEN_COOKIE);
  notify();
};

/**
 * Subscribe to token changes. Changes made through `setToken`/`removeToken` notify immediately;
 * window focus re-checks the cookie so a login/logout in another tab is picked up too.
 * Replaces the old 1-second `setInterval` cookie polling that was copied into several pages.
 */
export const subscribeToken = (listener: Listener) => {
  listeners.add(listener);
  window.addEventListener('focus', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('focus', listener);
  };
};
