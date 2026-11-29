import { describe, expect, it } from "vitest";

import { createRateLimiter } from "@/lib/rateLimit";

const setup = (capacity = 3, refillPerSecond = 1, maxKeys = 10_000) => {
  let time = 1_000_000;
  const limiter = createRateLimiter({ capacity, refillPerSecond, maxKeys, now: () => time });
  return {
    limiter,
    advance: (ms: number) => {
      time += ms;
    },
  };
};

describe("createRateLimiter", () => {
  it("allows a burst up to capacity then denies with a retry hint", () => {
    const { limiter } = setup();
    for (let i = 0; i < 3; i += 1) {
      expect(limiter.consume("a")).toMatchObject({ allowed: true, retryAfterSeconds: 0 });
    }
    const denied = limiter.consume("a");
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("refills tokens over time", () => {
    const { limiter, advance } = setup();
    for (let i = 0; i < 3; i += 1) {
      limiter.consume("a");
    }
    expect(limiter.consume("a").allowed).toBe(false);
    advance(1000);
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(false);
  });

  it("computes retryAfterSeconds from the refill rate", () => {
    const { limiter } = setup(1, 0.5);
    limiter.consume("a");
    expect(limiter.consume("a").retryAfterSeconds).toBe(2);
  });

  it("never refills beyond capacity", () => {
    const { limiter, advance } = setup();
    limiter.consume("a");
    advance(500);
    limiter.consume("a");
    advance(100_000);
    for (let i = 0; i < 3; i += 1) {
      expect(limiter.consume("a").allowed).toBe(true);
    }
    expect(limiter.consume("a").allowed).toBe(false);
  });

  it("tracks keys independently", () => {
    const { limiter } = setup(1);
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(false);
    expect(limiter.consume("b").allowed).toBe(true);
  });

  it("gives a client whose idle bucket was swept a full bucket", () => {
    const { limiter, advance } = setup(2, 1);
    limiter.consume("a");
    limiter.consume("a");
    limiter.consume("b");
    advance(2_001);
    limiter.consume("c");
    expect(limiter.consume("a")).toMatchObject({ allowed: true, remaining: 1 });
  });

  it("keeps counting recently used buckets while idle ones are swept", () => {
    const { limiter, advance } = setup(2, 1);
    limiter.consume("a");
    advance(1_500);
    limiter.consume("b");
    advance(1_000);
    expect(limiter.consume("c")).toMatchObject({ allowed: true, remaining: 1 });
    expect(limiter.consume("b")).toMatchObject({ allowed: true, remaining: 1 });
  });

  it("sweeps idle buckets at most once per second", () => {
    const { limiter, advance } = setup(1, 10);
    limiter.consume("a");
    advance(500);
    expect(limiter.consume("b").allowed).toBe(true);
    advance(600);
    expect(limiter.consume("c").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(true);
  });

  it("caps tracked keys, evicting the least recently used", () => {
    const { limiter } = setup(1, 0.001, 2);
    limiter.consume("a");
    limiter.consume("b");
    limiter.consume("a");
    limiter.consume("c");
    expect(limiter.consume("a").allowed).toBe(false);
    expect(limiter.consume("b").allowed).toBe(true);
  });

  it("reports limit, remaining tokens, reset time and window for rate-limit headers", () => {
    const { limiter } = setup(10, 0.2);
    expect(limiter.consume("a")).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      limit: 10,
      remaining: 9,
      resetSeconds: 5,
      windowSeconds: 50,
    });
    for (let i = 0; i < 9; i += 1) {
      limiter.consume("a");
    }
    expect(limiter.consume("a")).toEqual({
      allowed: false,
      retryAfterSeconds: 5,
      limit: 10,
      remaining: 0,
      resetSeconds: 50,
      windowSeconds: 50,
    });
  });

  it("uses the real clock by default", () => {
    const limiter = createRateLimiter({ capacity: 1, refillPerSecond: 0.001, maxKeys: 10 });
    expect(limiter.consume("x").allowed).toBe(true);
    expect(limiter.consume("x").allowed).toBe(false);
  });
});
