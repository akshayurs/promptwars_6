export type TtlCache<T> = {
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  size(): number;
};

type Entry<T> = { value: T; expiresAt: number };

export type TtlCacheOptions = { ttlMs: number; maxEntries: number; now?: () => number };

/** Time-bounded cache with a least-recently-used entry cap. */
export const createTtlCache = <T>({
  ttlMs,
  maxEntries,
  now = Date.now,
}: TtlCacheOptions): TtlCache<T> => {
  // Map iteration order doubles as LRU order: every read or write re-inserts the key at the end.
  const entries = new Map<string, Entry<T>>();
  return {
    get(key: string): T | undefined {
      const entry = entries.get(key);
      if (entry === undefined) {
        return undefined;
      }
      entries.delete(key);
      if (entry.expiresAt <= now()) {
        return undefined;
      }
      entries.set(key, entry);
      return entry.value;
    },
    set(key: string, value: T): void {
      entries.delete(key);
      entries.set(key, { value, expiresAt: now() + ttlMs });
      for (const oldest of entries.keys()) {
        if (entries.size <= maxEntries) {
          return;
        }
        entries.delete(oldest);
      }
    },
    size(): number {
      return entries.size;
    },
  };
};
