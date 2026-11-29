import type { TtlCache } from "@/lib/air/cache";
import { untilAborted } from "@/lib/upstream";

/** Loads a value for a key; the signal only bounds the load itself. */
type Loader<T> = (signal: AbortSignal) => Promise<T>;

export type CachedLoader<T> = (key: string, load: Loader<T>, signal: AbortSignal) => Promise<T>;

// Shared loads run on their own (never-aborted) signal, bounded by the fetcher's per-attempt
// timeout: one caller going away must not fail the others waiting on the same load.
const DETACHED = new AbortController().signal;

/**
 * Read-through cache that coalesces concurrent misses for a key into one load. Each caller still
 * stops waiting when its own signal aborts; a failed load caches nothing.
 */
export const createCachedLoader = <T>(cache: TtlCache<T>): CachedLoader<T> => {
  const pending = new Map<string, Promise<T>>();
  const start = (key: string, load: Loader<T>): Promise<T> => {
    const flight = load(DETACHED)
      .then((value) => {
        cache.set(key, value);
        return value;
      })
      .finally(() => {
        pending.delete(key);
      });
    pending.set(key, flight);
    return flight;
  };
  return (key, load, signal) => {
    const cached = cache.get(key);
    if (cached !== undefined) {
      return Promise.resolve(cached);
    }
    return untilAborted(pending.get(key) ?? start(key, load), signal);
  };
};
