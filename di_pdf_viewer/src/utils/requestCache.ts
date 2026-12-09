interface CacheEntry<T> {
  expiresAt: number;
  promise: Promise<T>;
}

const cache = new Map<string, CacheEntry<unknown>>();

/**
 * Memoizes an async request by key for `ttlMs`.
 * - Concurrent callers with the same key share one in-flight request (no duplicate calls when
 *   several components mount at once, e.g. every person row in the share dialog).
 * - Failed requests are evicted so the next call retries.
 */
export function cachedRequest<T>(key: string, fetcher: () => Promise<T>, ttlMs: number): Promise<T> {
  const now = Date.now();
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) return hit.promise;

  const promise = fetcher().catch((error: unknown) => {
    cache.delete(key);
    throw error;
  });
  cache.set(key, { expiresAt: now + ttlMs, promise });
  return promise;
}

/** Drops every cached entry whose key starts with `prefix`. */
export function invalidateCache(prefix: string) {
  Array.from(cache.keys())
    .filter((key) => key.startsWith(prefix))
    .forEach((key) => cache.delete(key));
}

export function clearCache() {
  cache.clear();
}

export const TTL = {
  SHORT: 30 * 1000,
  MEDIUM: 5 * 60 * 1000,
} as const;
