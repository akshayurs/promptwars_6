import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createJsonRoute, type RouteGuards } from "@/lib/api/route";
import { createConcurrencyLimiter } from "@/lib/concurrencyLimit";
import { LIMITS } from "@/lib/constants";
import { createLogger } from "@/lib/logger";
import { createRateLimiter } from "@/lib/rateLimit";
import { UpstreamError } from "@/lib/upstream";

const lines: string[] = [];
const Schema = z.object({ name: z.string().min(2) }).strict();
const execute =
  vi.fn<
    (
      input: { name: string },
      context: { signal: AbortSignal; correlationId: string },
    ) => Promise<unknown>
  >();

const guards = (capacity = 100, inFlight = 2): RouteGuards => ({
  limiter: createRateLimiter({ capacity, refillPerSecond: 0.001, now: () => 0 }),
  inFlight: createConcurrencyLimiter(inFlight),
  logger: createLogger((line) => lines.push(line)),
});

const post = (
  body: unknown,
  headers: Record<string, string> = {},
  init: RequestInit = {},
): Request =>
  new Request("http://localhost/api/test", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
    ...init,
  });

beforeEach(() => {
  lines.length = 0;
  execute.mockReset();
});

describe("createJsonRoute", () => {
  it("returns the executed result with security and rate-limit headers", async () => {
    execute.mockResolvedValue({ ok: true });
    const res = await createJsonRoute({ schema: Schema, execute, guards: guards() })(
      post({ name: "Delhi" }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("RateLimit")).toContain("r=99");
    expect(execute.mock.calls[0]?.[0]).toEqual({ name: "Delhi" });
  });

  it("rejects cross-site browser requests before reading the body", async () => {
    const res = await createJsonRoute({ schema: Schema, execute, guards: guards() })(
      post({ name: "x" }, { "sec-fetch-site": "cross-site" }),
    );
    expect(res.status).toBe(403);
    expect(execute).not.toHaveBeenCalled();
  });

  it("rate limits with Retry-After", async () => {
    const route = createJsonRoute({ schema: Schema, execute, guards: guards(1) });
    execute.mockResolvedValue({});
    await route(post({ name: "ab" }));
    const res = await route(post({ name: "ab" }));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it.each([
    ["wrong media type", post("x", { "content-type": "text/plain" }), 415],
    ["oversized body", post({ name: "a".repeat(LIMITS.requestBodyBytes) }), 413],
    ["invalid JSON", post("{"), 400],
  ])("rejects %s", async (_case, request, status) => {
    const res = await createJsonRoute({ schema: Schema, execute, guards: guards() })(request);
    expect(res.status).toBe(status);
  });

  it("lists validation issues by path", async () => {
    const res = await createJsonRoute({ schema: Schema, execute, guards: guards() })(
      post({ name: "a", extra: 1 }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { issues: Array<{ path: string }>; correlationId: string };
    expect(body.issues.map((issue) => issue.path)).toEqual(["name", ""]);
    expect(body.correlationId).toBe(res.headers.get("X-Request-Id"));
  });

  it("caps concurrent work per client", async () => {
    const gate = Promise.withResolvers<unknown>();
    execute.mockImplementationOnce(() => gate.promise);
    const route = createJsonRoute({ schema: Schema, execute, guards: guards(100, 1) });
    const first = route(post({ name: "ab" }));
    const second = await route(post({ name: "ab" }));
    expect(second.status).toBe(429);
    gate.resolve({});
    expect((await first).status).toBe(200);
  });

  it.each([
    ["timeout", 504],
    ["malformed", 502],
    ["upstream", 502],
    ["busy", 503],
  ] as const)("maps %s upstream failures to %d without leaking details", async (code, status) => {
    execute.mockRejectedValue(new UpstreamError(code, "Friendly message", 418));
    const res = await createJsonRoute({ schema: Schema, execute, guards: guards() })(
      post({ name: "ab" }),
    );
    expect(res.status).toBe(status);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("Friendly message");
    expect(res.headers.get("Retry-After")).toBe(code === "busy" ? "5" : null);
    expect(lines.at(-1)).toContain('"upstreamStatus":418');
  });

  it("logs upstream failures without a status too", async () => {
    execute.mockRejectedValue(new UpstreamError("timeout", "Slow"));
    await createJsonRoute({ schema: Schema, execute, guards: guards() })(post({ name: "ab" }));
    expect(lines.at(-1)).not.toContain("upstreamStatus");
  });

  it("hides unexpected errors behind a generic 500", async () => {
    execute.mockRejectedValue(new Error("secret stack"));
    const res = await createJsonRoute({ schema: Schema, execute, guards: guards() })(
      post({ name: "ab" }),
    );
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secret");
    execute.mockRejectedValue("not an error");
    expect(
      (await createJsonRoute({ schema: Schema, execute, guards: guards() })(post({ name: "ab" })))
        .status,
    ).toBe(500);
  });

  it("answers 499 when the client went away", async () => {
    const controller = new AbortController();
    execute.mockImplementation(() => {
      controller.abort();
      return Promise.reject(new Error("aborted"));
    });
    const res = await createJsonRoute({
      schema: Schema,
      execute,
      guards: guards(),
      timeoutMs: 1_000,
    })(post({ name: "ab" }, {}, { signal: controller.signal }));
    expect(res.status).toBe(499);
  });
});
