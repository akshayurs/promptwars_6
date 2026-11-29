import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createJsonFetcher, withParams, type FetchLike } from "@/lib/air/fetchJson";
import { LIMITS } from "@/lib/constants";
import { UpstreamError } from "@/lib/upstream";

const Schema = z.object({ value: z.number() });
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });
const signal = (): AbortSignal => new AbortController().signal;

const failWith = async (promise: Promise<unknown>): Promise<UpstreamError> => {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(UpstreamError);
  return error as UpstreamError;
};

describe("createJsonFetcher", () => {
  it("returns the validated body", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({ value: 3 }));
    await expect(createJsonFetcher(fetch)("https://x.test/a", Schema, signal())).resolves.toEqual({
      value: 3,
    });
    expect(fetch.mock.calls[0]?.[1].signal).toBeInstanceOf(AbortSignal);
  });

  it("retries a server error once, then reports it with the status", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({}, 500));
    const error = await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()));
    expect(error).toMatchObject({ code: "upstream", upstreamStatus: 500 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("recovers when the retry succeeds", async () => {
    const fetch = vi
      .fn<FetchLike>()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(json({ value: 1 }));
    await expect(createJsonFetcher(fetch)("https://x.test", Schema, signal())).resolves.toEqual({
      value: 1,
    });
  });

  it("maps 429 to busy", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({}, 429));
    expect(
      (await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()))).code,
    ).toBe("busy");
  });

  it.each([
    ["invalid JSON", new Response("not json")],
    ["a schema mismatch", json({ value: "three" })],
    ["an oversized body", new Response(" ".repeat(LIMITS.upstreamBodyBytes + 1))],
  ])("does not retry %s", async (_case, response) => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(response);
    expect(
      (await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()))).code,
    ).toBe("malformed");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each(["AbortError", "TimeoutError"])("maps %s to a timeout", async (name) => {
    const fetch = vi.fn<FetchLike>().mockRejectedValue(Object.assign(new Error("stop"), { name }));
    expect(
      (await failWith(createJsonFetcher(fetch)("https://x.test", Schema, signal()))).code,
    ).toBe("timeout");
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
