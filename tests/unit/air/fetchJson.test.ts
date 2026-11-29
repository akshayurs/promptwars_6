import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createJsonFetcher, withParams, type FetchLike } from "@/lib/air/fetchJson";
import { LIMITS, OPEN_METEO } from "@/lib/constants";
import { UpstreamError } from "@/lib/upstream";

const Schema = z.object({ value: z.number() });
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });
const signal = (): AbortSignal => new AbortController().signal;
const noWait = () => vi.fn(() => Promise.resolve());

const failWith = async (promise: Promise<unknown>): Promise<UpstreamError> => {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(UpstreamError);
  return error as UpstreamError;
};

afterEach(() => {
  vi.useRealTimers();
});

describe("createJsonFetcher", () => {
  it("returns the validated body", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({ value: 3 }));
    await expect(createJsonFetcher(fetch)("https://x.test/a", Schema, signal())).resolves.toEqual({
      value: 3,
    });
  });

  it("refuses redirects and bounds each attempt with a signal", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({ value: 3 }));
    await createJsonFetcher(fetch)("https://x.test/a", Schema, signal());
    expect(fetch.mock.calls[0]?.[1]).toEqual({
      signal: expect.any(AbortSignal) as AbortSignal,
      redirect: "error",
    });
  });

  it("retries a server error once after a jittered pause, then reports its status", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({}, 500));
    const sleep = noWait();
    const error = await failWith(
      createJsonFetcher(fetch, { sleep, random: () => 0 })("https://x.test", Schema, signal()),
    );
    expect(error).toMatchObject({ code: "upstream", upstreamStatus: 500 });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledExactlyOnceWith(OPEN_METEO.retryDelayMs, expect.any(AbortSignal));
  });

  it("recovers when the retry succeeds", async () => {
    const fetch = vi
      .fn<FetchLike>()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(json({ value: 1 }));
    await expect(
      createJsonFetcher(fetch, { sleep: noWait() })("https://x.test", Schema, signal()),
    ).resolves.toEqual({ value: 1 });
  });

  it("waits with a real timer by default", async () => {
    vi.useFakeTimers();
    const fetch = vi
      .fn<FetchLike>()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(json({ value: 1 }));
    const pending = createJsonFetcher(fetch)("https://x.test", Schema, signal());
    await vi.advanceTimersByTimeAsync(OPEN_METEO.retryDelayMs);
    await expect(pending).resolves.toEqual({ value: 1 });
  });

  it("does not retry a client error", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({}, 404));
    const error = await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()));
    expect(error).toMatchObject({ code: "upstream", upstreamStatus: 404 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("reports a rate-limited answer as busy without retrying it", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({}, 429));
    const error = await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()));
    expect(error).toMatchObject({ code: "busy", upstreamStatus: 429 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["invalid JSON", () => new Response("not json")],
    ["a schema mismatch", () => json({ value: "three" })],
    ["an oversized body", () => new Response(" ".repeat(LIMITS.upstreamBodyBytes + 1))],
    [
      "a declared oversized body",
      () =>
        new Response("{}", {
          headers: { "content-length": String(LIMITS.upstreamBodyBytes + 1) },
        }),
    ],
  ])("reports %s as malformed without retrying", async (_case, response) => {
    const fetch = vi.fn<FetchLike>().mockImplementation(() => Promise.resolve(response()));
    const error = await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()));
    expect(error.code).toBe("malformed");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("stops reading an oversized body once it passes the cap", async () => {
    let pulls = 0;
    const chunk = new Uint8Array(LIMITS.upstreamBodyBytes / 4).fill(32);
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(chunk);
      },
    });
    const fetch = vi.fn<FetchLike>().mockResolvedValue(new Response(body));
    await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()));
    expect(pulls).toBeLessThan(10);
  });

  it("accepts a body exactly at the cap", async () => {
    const text = JSON.stringify({ value: 1 });
    const padded = text.padEnd(LIMITS.upstreamBodyBytes, " ");
    const fetch = vi.fn<FetchLike>().mockResolvedValue(new Response(padded));
    await expect(createJsonFetcher(fetch)("https://x.test", Schema, signal())).resolves.toEqual({
      value: 1,
    });
  });

  it("gives up on a hung upstream once the per-attempt timeout fires, and retries once", async () => {
    const fetch = vi.fn<FetchLike>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason as Error);
          });
        }),
    );
    const fetcher = createJsonFetcher(fetch, { sleep: noWait(), timeoutMs: 5 });
    const error = await failWith(fetcher("https://x.test", Schema, signal()));
    expect(error.code).toBe("timeout");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each(["AbortError", "TimeoutError"])("maps %s to a timeout", async (name) => {
    const fetch = vi.fn<FetchLike>().mockRejectedValue(Object.assign(new Error("stop"), { name }));
    const fetcher = createJsonFetcher(fetch, { sleep: noWait() });
    expect((await failWith(fetcher("https://x.test", Schema, signal()))).code).toBe("timeout");
  });

  it("stops at once when the caller cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetch = vi.fn<FetchLike>().mockRejectedValue(new TypeError("aborted"));
    await failWith(createJsonFetcher(fetch)("https://x.test", Schema, controller.signal));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("withParams", () => {
  it("encodes parameters onto the fixed base URL", () => {
    expect(withParams("https://x.test/v1/search", { name: "São Paulo & co", count: "5" })).toBe(
      "https://x.test/v1/search?name=S%C3%A3o+Paulo+%26+co&count=5",
    );
  });
});
