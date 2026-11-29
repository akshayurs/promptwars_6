import { describe, expect, it } from "vitest";

import { createTtlCache } from "@/lib/air/cache";

const clock = (): { now: () => number; advance: (ms: number) => void } => {
  let at = 0;
  return {
    now: () => at,
    advance: (ms) => {
      at += ms;
    },
  };
};

describe("createTtlCache", () => {
  it("returns stored values until they expire", () => {
    const time = clock();
    const cache = createTtlCache<string>({ ttlMs: 100, maxEntries: 5, now: time.now });
    cache.set("a", "one");
    time.advance(99);
    expect(cache.get("a")).toBe("one");
    time.advance(1);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.size()).toBe(0);
  });

  it("returns undefined for unknown keys", () => {
    expect(createTtlCache<string>({ ttlMs: 10, maxEntries: 1 }).get("missing")).toBeUndefined();
  });

  it("evicts the least recently used entry beyond the cap", () => {
    const time = clock();
    const cache = createTtlCache<number>({ ttlMs: 1_000, maxEntries: 2, now: time.now });
    cache.set("a", 1);
    cache.set("b", 2);
    expect(cache.get("a")).toBe(1);
    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
    expect(cache.size()).toBe(2);
  });

  it("replaces a value and restarts its lifetime", () => {
    const time = clock();
    const cache = createTtlCache<number>({ ttlMs: 100, maxEntries: 2, now: time.now });
    cache.set("a", 1);
    time.advance(80);
    cache.set("a", 2);
    time.advance(80);
    expect(cache.get("a")).toBe(2);
  });
});
