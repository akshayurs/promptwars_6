import { afterEach, describe, expect, it, vi } from "vitest";

import { API } from "@/lib/constants";
import { UpstreamError, untilAborted, wait, withJitter } from "@/lib/upstream";

describe("UpstreamError", () => {
  it("carries the upstream status and retry hint when given", () => {
    expect(
      new UpstreamError("busy", "Busy", { upstreamStatus: 429, retryAfterMs: 1_000 }),
    ).toMatchObject({ code: "busy", message: "Busy", upstreamStatus: 429, retryAfterMs: 1_000 });
  });

  it("leaves the details unset by default", () => {
    expect(new UpstreamError("timeout", "Slow")).toMatchObject({
      upstreamStatus: undefined,
      retryAfterMs: undefined,
    });
  });
});

describe("wait", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves after the delay", async () => {
    vi.useFakeTimers();
    let done = false;
    const pending = wait(1_000).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  });

  it("ends early when the signal aborts", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = wait(60_000, controller.signal);
    controller.abort();
    await expect(pending).resolves.toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("withJitter", () => {
  it("keeps the full delay at the bottom of the random range", () => {
    expect(withJitter(1_000, () => 0)).toBe(1_000);
  });

  it("shortens the delay by at most the jitter ratio", () => {
    expect(withJitter(1_000, () => 1)).toBe(1_000 * (1 - API.retryJitterRatio));
  });
});

describe("untilAborted", () => {
  it("settles with the work when the signal stays quiet", async () => {
    await expect(untilAborted(Promise.resolve(3), new AbortController().signal)).resolves.toBe(3);
  });

  it("passes on the work's own failure", async () => {
    const failure = new Error("boom");
    await expect(untilAborted(Promise.reject(failure), new AbortController().signal)).rejects.toBe(
      failure,
    );
  });

  it("rejects with a timeout as soon as the signal aborts, without waiting for the work", async () => {
    const controller = new AbortController();
    const pending = untilAborted(new Promise(() => undefined), controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: "timeout" });
  });

  it("rejects at once for a signal that has already aborted", async () => {
    await expect(untilAborted(Promise.resolve(1), AbortSignal.abort())).rejects.toMatchObject({
      code: "timeout",
    });
  });
});
