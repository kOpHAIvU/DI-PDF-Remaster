import { SHARED_LINK_PARAM } from '~/constants/onboarding';

const FILE_PATH = /^\/file\/([A-Za-z0-9_-]+)\/?$/;

/**
 * Turns a pasted share link into the path to open, or `null` when it isn't a link to a file of this app.
 * Accepts a full URL on `origin` or a bare path (`/file/<id>?shared=<token>`). Only the file id and the `shared` token
 * are kept, so nothing else from the pasted text reaches the router.
 */
export function parseSharedLink(text: string, origin: string): string | null {
  const value = text.trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  const match = FILE_PATH.exec(url.pathname);
  if (!match) return null;
  const token = url.searchParams.get(SHARED_LINK_PARAM);
  const path = `/file/${match[1]}`;
  return token ? `${path}?${new URLSearchParams({ [SHARED_LINK_PARAM]: token }).toString()}` : path;
}
