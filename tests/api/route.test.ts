import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createCapacity } from "@/lib/api/capacity";
import { createJsonRoute, type RouteDefinition, type RouteGuards } from "@/lib/api/route";
import { createConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { LIMITS } from "@/lib/constants";
import type { GenerationContext } from "@/lib/gemini";
import { createLogger } from "@/lib/logger";
import { createRateLimiter } from "@/lib/rateLimit";
import { UpstreamError } from "@/lib/upstream";

type Input = { name: string };

const lines: string[] = [];
const Schema = z.object({ name: z.string().min(2) }).strict();
const execute = vi.fn<(input: Input, context: GenerationContext) => Promise<unknown>>();

const guards = (overrides: Partial<RouteGuards> = {}): RouteGuards => ({
  identify: () => "client-a",
  limiter: createRateLimiter({ capacity: 100, refillPerSecond: 0.001, maxKeys: 10, now: () => 0 }),
  inFlight: createConcurrencyLimiter(2),
  logger: createLogger((line) => lines.push(line)),
  ...overrides,
});

const route = (overrides: Partial<RouteDefinition<Input>> = {}) =>
  createJsonRoute({ schema: Schema, execute, guards: guards(), ...overrides });

const post = (body: unknown, headers: Record<string, string> = {}, init: RequestInit = {}) =>
  new Request("http://localhost/api/test", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
    ...init,
  });

const VALID = { name: "Delhi" };

beforeEach(() => {
  lines.length = 0;
  execute.mockReset();
});

describe("createJsonRoute success", () => {
  it("returns the executed result as JSON with status 200", async () => {
    execute.mockResolvedValue({ ok: true });
    const res = await route()(post(VALID));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(execute.mock.calls[0]?.[0]).toEqual(VALID);
  });

  it("sends the locked-down API security headers", async () => {
    execute.mockResolvedValue({});
    const res = await route()(post(VALID));
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Content-Security-Policy")).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
  });

  it("describes the caller's bucket in RateLimit-Policy and RateLimit headers", async () => {
    execute.mockResolvedValue({});
    const res = await route()(post(VALID));
    expect(res.headers.get("RateLimit-Policy")).toBe('"default";q=100;w=100000');
    expect(res.headers.get("RateLimit")).toBe('"default";r=99;t=1000');
  });

  it("accepts a body exactly at the byte limit", async () => {
    execute.mockResolvedValue({});
    const padding = LIMITS.requestBodyBytes - JSON.stringify({ name: "" }).length;
    const res = await route({ schema: z.object({ name: z.string() }) })(
      post({ name: "a".repeat(padding) }),
    );
    expect(res.status).toBe(200);
  });
});

describe("createJsonRoute rejections", () => {
  it("rejects cross-site browser requests before running anything", async () => {
    const res = await route()(post(VALID, { "sec-fetch-site": "cross-site" }));
    expect(res.status).toBe(403);
    expect(execute).not.toHaveBeenCalled();
  });

  it("answers 429 with Retry-After once the caller's bucket is empty", async () => {
    const limiter = createRateLimiter({ capacity: 1, refillPerSecond: 0.001, maxKeys: 10 });
    const handler = createJsonRoute({ schema: Schema, execute, guards: guards({ limiter }) });
    execute.mockResolvedValue({});
    await handler(post(VALID));
    const res = await handler(post(VALID));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("skips per-client buckets for callers without a trusted address", async () => {
    const limiter = createRateLimiter({ capacity: 1, refillPerSecond: 0.001, maxKeys: 10 });
    const handler = createJsonRoute({
      schema: Schema,
      execute,
      guards: guards({ identify: () => undefined, limiter }),
    });
    execute.mockResolvedValue({});
    expect((await handler(post(VALID))).status).toBe(200);
    const second = await handler(post(VALID));
    expect(second.status).toBe(200);
    expect(second.headers.get("RateLimit")).toBeNull();
    expect(limiter.size()).toBe(0);
  });

  it.each([
    ["wrong media type", post("x", { "content-type": "text/plain" }), 415],
    ["oversized body", post({ name: "a".repeat(LIMITS.requestBodyBytes) }), 413],
    ["invalid JSON", post("{"), 400],
  ])("rejects a %s", async (_case, request, status) => {
    expect((await route()(request)).status).toBe(status);
  });

  it("lists validation issues by path with the correlation id", async () => {
    const res = await route()(post({ name: "a", extra: 1 }));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { issues: Array<{ path: string }>; correlationId: string };
    expect(body.issues.map((issue) => issue.path)).toEqual(["name", ""]);
    expect(body.correlationId).toBe(res.headers.get("X-Request-Id"));
  });
});

describe("createJsonRoute running work", () => {
  it("answers 429 while the caller's in-flight cap is taken", async () => {
    const gate = Promise.withResolvers<unknown>();
    execute.mockImplementationOnce(() => gate.promise);
    const handler = route({ guards: guards({ inFlight: createConcurrencyLimiter(1) }) });
    const first = handler(post(VALID));
    const second = await handler(post(VALID));
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBe("10");
    gate.resolve({});
    expect((await first).status).toBe(200);
  });

  it("releases the caller's slot after a success", async () => {
    execute.mockResolvedValue({});
    const handler = route({ guards: guards({ inFlight: createConcurrencyLimiter(1) }) });
    expect((await handler(post(VALID))).status).toBe(200);
    expect((await handler(post(VALID))).status).toBe(200);
  });

  it("releases the caller's slot after a failure", async () => {
    execute.mockRejectedValueOnce(new UpstreamError("upstream", "down")).mockResolvedValue({});
    const handler = route({ guards: guards({ inFlight: createConcurrencyLimiter(1) }) });
    expect((await handler(post(VALID))).status).toBe(502);
    expect((await handler(post(VALID))).status).toBe(200);
  });

  it("answers 503 when process-wide capacity is full and frees the caller's slot", async () => {
    const capacity = createCapacity({ maxConcurrent: 1, dailyBudget: 10 });
    const gate = Promise.withResolvers<unknown>();
    execute.mockImplementationOnce(() => gate.promise).mockResolvedValue({});
    const handler = route({
      guards: guards({ capacity, identify: (request) => request.headers.get("x-test") ?? "" }),
    });
    const first = handler(post(VALID, { "x-test": "a" }));
    const busy = await handler(post(VALID, { "x-test": "b" }));
    expect(busy.status).toBe(503);
    expect(busy.headers.get("Retry-After")).toBe("5");
    expect(busy.headers.get("RateLimit")).toContain("r=99");
    gate.resolve({});
    expect((await first).status).toBe(200);
    expect((await handler(post(VALID, { "x-test": "b" }))).status).toBe(200);
  });

  it("answers 504 and aborts the work when it outlives the timeout", async () => {
    const seen: AbortSignal[] = [];
    execute.mockImplementation((_input, context) => {
      seen.push(context.signal);
      return new Promise(() => undefined);
    });
    const res = await route({ timeoutMs: 20 })(post(VALID));
    expect(res.status).toBe(504);
    expect(seen[0]?.aborted).toBe(true);
  });

  it("answers 499 when the client went away", async () => {
    const controller = new AbortController();
    execute.mockImplementation(() => {
      controller.abort();
      return Promise.reject(new Error("aborted"));
    });
    const res = await route({ timeoutMs: 1_000 })(post(VALID, {}, { signal: controller.signal }));
    expect(res.status).toBe(499);
  });
});

describe("createJsonRoute failures", () => {
  it.each([
    ["timeout", 504],
    ["malformed", 502],
    ["upstream", 502],
    ["busy", 503],
  ] as const)("maps a %s failure to %d with its safe message", async (code, status) => {
    execute.mockRejectedValue(new UpstreamError(code, "Friendly message", { upstreamStatus: 418 }));
    const res = await route()(post(VALID));
    expect(res.status).toBe(status);
    await expect(res.json()).resolves.toMatchObject({ error: "Friendly message" });
    expect(lines.at(-1)).toContain('"upstreamStatus":418');
  });

  it("asks a client to retry a busy dependency after the default pause", async () => {
    execute.mockRejectedValue(new UpstreamError("busy", "Busy"));
    expect((await route()(post(VALID))).headers.get("Retry-After")).toBe("5");
  });

  it("passes on a busy dependency's own retry hint, rounded up to seconds", async () => {
    execute.mockRejectedValue(new UpstreamError("busy", "Busy", { retryAfterMs: 17_200 }));
    expect((await route()(post(VALID))).headers.get("Retry-After")).toBe("18");
  });

  it("sends no Retry-After for failures that are not busy", async () => {
    execute.mockRejectedValue(new UpstreamError("upstream", "Down"));
    expect((await route()(post(VALID))).headers.get("Retry-After")).toBeNull();
  });

  it("logs upstream failures without a status when there is none", async () => {
    execute.mockRejectedValue(new UpstreamError("timeout", "Slow"));
    await route()(post(VALID));
    expect(lines.at(-1)).not.toContain("upstreamStatus");
  });

  it("hides an unexpected error behind a generic 500", async () => {
    execute.mockRejectedValue(new Error("secret stack"));
    const res = await route()(post(VALID));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secret");
  });

  it("answers 500 when the work throws something that is not an Error", async () => {
    execute.mockRejectedValue("not an error");
    expect((await route()(post(VALID))).status).toBe(500);
    expect(lines.at(-1)).toContain('"reason":"unknown"');
  });
});
