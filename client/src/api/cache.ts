import apiClient from "./apiClient";

// In-memory GET cache. Used to show the last good response immediately
// when the user switches sidebar pages, instead of flashing a loader.
const memory = new Map<string, unknown>();

// Share one in-flight request for the same URL (React Strict Mode, remounts).
const inflight = new Map<string, Promise<unknown>>();

/** Read a previously cached GET body, if we have one. */
export function peekCache<T>(key: string): T | undefined {
  return memory.get(key) as T | undefined;
}

/** Store any value under a cache key (GET url, or a custom key like chat). */
export function setCache(key: string, data: unknown): void {
  memory.set(key, data);
}

/** Drop one key, or every key that starts with a prefix. */
export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    memory.clear();
    return;
  }
  for (const key of Array.from(memory.keys())) {
    if (key.startsWith(prefix) || key.includes(prefix)) {
      memory.delete(key);
    }
  }
}

/**
 * GET with cache + in-flight dedupe.
 * Callers can peekCache first to paint stale data, then call this to refresh.
 */
export function cachedGet<T>(url: string): Promise<T> {
  const pending = inflight.get(url);
  if (pending) {
    return pending as Promise<T>;
  }

  const request = apiClient
    .get(url)
    .then((res) => {
      memory.set(url, res.data);
      inflight.delete(url);
      return res.data as T;
    })
    .catch((err) => {
      inflight.delete(url);
      throw err;
    });

  inflight.set(url, request);
  return request as Promise<T>;
}
