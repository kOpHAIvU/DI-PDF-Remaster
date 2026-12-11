import { RECENT_SEARCHES_KEY, RECENT_SEARCHES_MAX } from '~/constants/organize';

/** The last searches of one user, newest first. Kept in this browser only, never sent anywhere. */
export function readRecentSearches(userId: string | undefined): string[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_KEY + userId) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(userId: string | undefined, query: string) {
  const q = query.trim();
  if (!userId || !q || typeof window === 'undefined') return;
  const next = [q, ...readRecentSearches(userId).filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(
    0,
    RECENT_SEARCHES_MAX,
  );
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY + userId, JSON.stringify(next));
  } catch {
    // Storage full or blocked: recent searches are a nicety.
  }
}
